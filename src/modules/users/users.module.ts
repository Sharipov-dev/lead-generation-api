import { Module } from '@nestjs/common';
import { UsersController } from './controllers/users.controller.js';
import { UsersRepository } from './repositories/users.repository.js';
import { GetMeUseCase } from './use-cases/get-me.use-case.js';
import { UpdateProfileUseCase } from './use-cases/update-profile.use-case.js';

@Module({
  controllers: [UsersController],
  providers: [UsersRepository, GetMeUseCase, UpdateProfileUseCase],
  exports: [GetMeUseCase],
})
export class UsersModule {}
