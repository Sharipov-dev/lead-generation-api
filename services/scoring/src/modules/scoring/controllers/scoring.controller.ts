import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  scoreRequestSchema,
  type ScoreRequest,
  type ScoreResponse,
} from '../dto/scoring.contract.js';
import { ScorePlacesUseCase } from '../use-cases/score-places.use-case.js';

@Controller()
export class ScoringController {
  constructor(private readonly scorePlaces: ScorePlacesUseCase) {}

  /** Scores a batch of places for one profile. Creates nothing → 200. */
  @Post('score')
  @HttpCode(200)
  score(
    @Body({ schema: scoreRequestSchema }) body: ScoreRequest,
  ): Promise<ScoreResponse> {
    return this.scorePlaces.execute(body);
  }
}
