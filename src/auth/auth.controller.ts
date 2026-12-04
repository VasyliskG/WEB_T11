import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { authConfig } from '../config/auth.config';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { AccessTokenResponseDto, PublicUserDto } from './dto/auth-response.dto';
import {
  ApiErrorResponse,
  ApiValidationError,
  BEARER_AUTH,
} from '../common/swagger/api-responses.decorator';

const REFRESH_COOKIE = 'refreshToken';

const refreshCookieOptions: CookieOptions = {
  httpOnly: true, // недоступна з JavaScript (захист від XSS)
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict', // не надсилається з чужих сайтів (захист від CSRF)
  path: '/auth', // браузер надсилає cookie лише на /auth/*
};

@ApiTags('Автентифікація')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Реєстрація покупця (роль CUSTOMER)' })
  @ApiCreatedResponse({
    description: 'Користувача створено',
    type: PublicUserDto,
  })
  @ApiValidationError(
    'Некоректний email або пароль',
    ['Некоректний email', 'Пароль має містити щонайменше 6 символів'],
    '/auth/register',
  )
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'Email уже зайнятий',
    'Користувач з таким email вже існує',
    '/auth/register',
  )
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Вхід: видає access token (тіло) та refresh token (cookie)',
    description:
      'Скопіюйте accessToken і вставте у вікно «Authorize» (без префікса Bearer).',
  })
  @ApiOkResponse({ description: 'Успішний вхід', type: AccessTokenResponseDto })
  @ApiValidationError('Некоректний email', ['Некоректний email'], '/auth/login')
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Невірні облікові дані',
    'Невірні облікові дані',
    '/auth/login',
  )
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.login(dto);
    this.setRefreshCookie(res, refreshToken);
    return { accessToken };
  }

  @Get('me')
  @ApiBearerAuth(BEARER_AUTH)
  @ApiOperation({ summary: 'Профіль поточного користувача' })
  @ApiOkResponse({ type: PublicUserDto })
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Немає або невалідний токен',
    'Unauthorized',
    '/auth/me',
  )
  me(@CurrentUser('id') userId: string) {
    return this.authService.me(userId);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('refreshToken')
  @ApiOperation({ summary: 'Ротація токенів за refresh token з cookie' })
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Refresh token відсутній/відкликаний',
    'Refresh token відсутній',
    '/auth/refresh',
  )
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.refresh(
      this.readRefreshCookie(req),
    );
    this.setRefreshCookie(res, refreshToken);
    return { accessToken };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Вихід: відкликає refresh token і очищає cookie' })
  @ApiNoContentResponse({ description: 'Сесію завершено' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(this.readRefreshCookie(req));
    res.clearCookie(REFRESH_COOKIE, refreshCookieOptions);
  }

  private readRefreshCookie(req: Request): string | undefined {
    const cookies = req.cookies as Record<string, string | undefined>;
    return cookies?.[REFRESH_COOKIE];
  }

  private setRefreshCookie(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE, token, {
      ...refreshCookieOptions,
      maxAge: authConfig.refreshCookieMaxAge,
    });
  }
}
