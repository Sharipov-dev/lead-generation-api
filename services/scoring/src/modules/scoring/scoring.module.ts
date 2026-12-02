import { Module } from '@nestjs/common';
import { ScoringController } from './controllers/scoring.controller.js';
import { scoringModelProvider } from './models/scoring-model.provider.js';
import { ScorePlacesUseCase } from './use-cases/score-places.use-case.js';

@Module({
  controllers: [ScoringController],
  providers: [scoringModelProvider, ScorePlacesUseCase],
})
export class ScoringModule {}
