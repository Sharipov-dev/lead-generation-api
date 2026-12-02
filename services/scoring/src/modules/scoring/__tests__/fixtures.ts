import {
  scoreRequestSchema,
  type ScoreRequest,
  type ScoreRequestInput,
} from '../dto/scoring.contract.js';
import type { ScoringBatch } from '../models/scoring-model.js';
import { signalsToAnswer, toPromptPlace } from '../services/place-facts.js';

type PlaceInput = ScoreRequestInput['places'][number];

export function placeInput(overrides: Partial<PlaceInput> = {}): PlaceInput {
  return {
    placeId: 'ChIJ-plumber-1',
    name: 'Ace Plumbing',
    primaryType: 'plumber',
    types: ['plumber', 'point_of_interest'],
    rating: 4.6,
    userRatingCount: 120,
    website: 'https://aceplumbing.example',
    domain: 'aceplumbing.example',
    site: {
      status: 'ok',
      emailsCount: 1,
      bookingTools: [],
      adPixels: ['google_ads'],
      hasVideo: false,
      mobileReady: true,
      footerYear: 2019,
      platform: 'wordpress',
    },
    siteText: 'Emergency plumbing and bathroom remodels since 1998.',
    ...overrides,
  };
}

export function requestInput(
  places: PlaceInput[] = [placeInput()],
): ScoreRequestInput {
  return {
    profile: {
      services: ['web'],
      offer: 'Websites with online booking for trades',
      price: '2k_5k',
      industries: ['plumbing'],
      signals: { booking: 'must', site: 'nice', rating: 'ignore' },
      languages: ['English'],
    },
    places,
  };
}

/** Parsed request (defaults applied), as the controller receives it. */
export function request(places?: PlaceInput[]): ScoreRequest {
  return scoreRequestSchema.parse(requestInput(places));
}

export function batchOf(req: ScoreRequest = request()): ScoringBatch {
  return {
    profile: req.profile,
    signals: signalsToAnswer(req.profile),
    places: req.places.map((p, i) => toPromptPlace(p, i)),
  };
}
