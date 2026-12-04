import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @ApiProperty({
    description: 'Email (унікальний)',
    example: 'buyer@example.com',
    format: 'email',
    maxLength: 255,
  })
  @IsEmail({}, { message: 'Некоректний email' })
  @MaxLength(255)
  email: string;

  @ApiProperty({
    description: 'Пароль 6–72 символи, щонайменше одна літера та одна цифра',
    example: 'strongPassword123',
    format: 'password',
    minLength: 6,
    maxLength: 72,
  })
  @IsString()
  @MinLength(6, { message: 'Пароль має містити щонайменше 6 символів' })
  // bcrypt враховує лише перші 72 байти пароля
  @MaxLength(72, { message: 'Пароль не може бути довшим за 72 символи' })
  @Matches(/^(?=.*[A-Za-zА-Яа-яІіЇїЄєҐґ])(?=.*\d).+$/, {
    message: 'Пароль має містити щонайменше одну літеру та одну цифру',
  })
  password: string;
}
