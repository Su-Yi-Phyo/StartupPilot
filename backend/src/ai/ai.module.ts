import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiProvider } from './ai-provider';
import { HttpAiProvider } from './http-ai.provider';
@Module({ imports: [ConfigModule], providers: [{ provide: AiProvider, useClass: HttpAiProvider }], exports: [AiProvider] })
export class AiModule {}
