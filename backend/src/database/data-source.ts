import 'reflect-metadata';
import { config } from 'dotenv';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { databaseOptions } from './options';
import { validateEnvironment } from './environment';

config({ path: '../.env', quiet: true });
export default new DataSource(databaseOptions(new ConfigService(validateEnvironment(process.env))));
