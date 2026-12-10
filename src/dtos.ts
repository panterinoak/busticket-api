import {IsIn,IsInt,IsOptional,IsPositive,IsString,IsUUID,Length,Matches,Max} from 'class-validator';
import {Transform} from 'class-transformer';
export class PasajeroDto {
  @Matches(/^[A-Z0-9]{6,16}$/) documento!: string;
  @Transform(({value})=>typeof value==='string'?value.trim():value)
  @IsString() @Length(2,100) @Matches(/\S/) nombre!: string;
}
export class ReservaDto {
  @IsUUID('4') solicitud!: string;
  @IsInt() @IsPositive() @Max(2147483647) pasajeroId!: number;
  @IsInt() @IsPositive() @Max(2147483647) viajeId!: number;
  @IsInt() @IsPositive() @Max(2147483647) asientoId!: number;
}
export class PagoDto { @IsIn(['EFECTIVO','TRANSFERENCIA']) metodo!: string; }
export class BusquedaDto {
  @IsOptional() @IsString() @Length(1,70) origen?: string;
  @IsOptional() @IsString() @Length(1,70) destino?: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) fecha?: string;
}
