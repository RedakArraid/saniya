import { Module } from '@nestjs/common';
import { BoxtalController } from './boxtal.controller';
import { BoxtalService } from './boxtal.service';

@Module({
  controllers: [BoxtalController],
  providers: [BoxtalService],
  exports: [BoxtalService],
})
export class BoxtalModule {}
