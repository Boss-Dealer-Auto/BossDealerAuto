import { Module } from '@nestjs/common';
import { PublicContactController, SettingsController } from './settings.controller.js';
import { SettingsService } from './settings.service.js';

@Module({ controllers: [SettingsController, PublicContactController], providers: [SettingsService] })
export class SettingsModule {}
