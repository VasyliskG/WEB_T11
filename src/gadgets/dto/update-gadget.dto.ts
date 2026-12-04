import { PartialType } from '@nestjs/swagger';
import { CreateGadgetDto } from './create-gadget.dto';

/**
 * Часткове оновлення: усі поля CreateGadgetDto необов'язкові.
 * PartialType з @nestjs/swagger (а не mapped-types) переносить і
 * валідацію, і метадані @ApiProperty у схему OpenAPI.
 */
export class UpdateGadgetDto extends PartialType(CreateGadgetDto) {}
