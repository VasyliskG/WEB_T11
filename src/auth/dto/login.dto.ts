import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @ApiProperty({
    description: 'Email користувача',
    example: 'admin@example.com',
    format: 'email',
  })
  @IsEmail({}, { message: 'Некоректний email' })
  email: string;

  @ApiProperty({
    description: 'Пароль',
    example: 'Admin12345',
    format: 'password',
    maxLength: 72,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  password: string;
}
