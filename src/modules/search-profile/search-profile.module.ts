import { Module } from '@nestjs/common';
import { ExclusionsController } from './controllers/exclusions.controller.js';
import { SearchProfileController } from './controllers/search-profile.controller.js';
import { ExclusionsRepository } from './repositories/exclusions.repository.js';
import { SearchProfilesRepository } from './repositories/search-profiles.repository.js';
import { SkipListParserService } from './services/skip-list-parser.service.js';
import { AddExclusionsUseCase } from './use-cases/add-exclusions.use-case.js';
import { CompleteSearchProfileUseCase } from './use-cases/complete-search-profile.use-case.js';
import { DeleteSearchProfileUseCase } from './use-cases/delete-search-profile.use-case.js';
import { GetSearchProfileUseCase } from './use-cases/get-search-profile.use-case.js';
import { ImportSkipListUseCase } from './use-cases/import-skip-list.use-case.js';
import { ListExclusionsUseCase } from './use-cases/list-exclusions.use-case.js';
import { RemoveExclusionUseCase } from './use-cases/remove-exclusion.use-case.js';
import { SaveSearchProfileStepUseCase } from './use-cases/save-search-profile-step.use-case.js';

/** Onboarding answers (search profile) and the skip list. */
@Module({
  controllers: [SearchProfileController, ExclusionsController],
  providers: [
    SearchProfilesRepository,
    ExclusionsRepository,
    SkipListParserService,
    GetSearchProfileUseCase,
    SaveSearchProfileStepUseCase,
    CompleteSearchProfileUseCase,
    DeleteSearchProfileUseCase,
    ListExclusionsUseCase,
    AddExclusionsUseCase,
    ImportSkipListUseCase,
    RemoveExclusionUseCase,
  ],
})
export class SearchProfileModule {}
