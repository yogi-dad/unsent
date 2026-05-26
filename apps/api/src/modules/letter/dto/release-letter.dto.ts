import {
  IsArray,
  IsInt,
  IsNumber,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';

export class ReleaseLetterDto {
  @IsInt()
  @Min(0)
  wordCount: number;

  @IsInt()
  @Min(0)
  charCount: number;

  @IsArray()
  @IsString({ each: true })
  keywordFlags: string[];

  @ValidateIf((o: ReleaseLetterDto) => o.sentimentScore !== null)
  @IsNumber()
  sentimentScore: number | null;
}
