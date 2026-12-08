import { BadRequestException, PipeTransform } from '@nestjs/common';

/** Parses a positive integer route parameter such as :id. */
export class IdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid id');
    }
    return id;
  }
}
