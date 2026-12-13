/** The meal-estimate contract every AI provider must meet (spec §3.6). */
import type { MealType } from '../dates';

export type Confidence = 'low' | 'medium' | 'high';

export interface EstimateItem {
  name: string;
  amount: number;
  unit: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  assumption: string | null;
}

export interface MealEstimate {
  items: EstimateItem[];
  confidence: Confidence;
  note: string | null;
}

export interface EstimateRequest {
  text: string | null;
  imageBase64Jpeg: string | null;
  mealType: MealType;
  /** For "Adjust": the items currently on the review screen, plus the user's instruction in `text`. */
  currentItems: EstimateItem[] | null;
}

/** JSON Schema used for the providers' structured-output mode. Every field required (nullable where optional). */
export const ESTIMATE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items', 'confidence', 'note'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'amount', 'unit', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'assumption'],
        properties: {
          name: { type: 'string' },
          amount: { type: 'number' },
          unit: { type: 'string' },
          kcal: { type: 'number' },
          protein_g: { type: 'number' },
          carbs_g: { type: 'number' },
          fat_g: { type: 'number' },
          assumption: { type: ['string', 'null'] },
        },
      },
    },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    note: { type: ['string', 'null'] },
  },
} as const;

/** Tracking only: estimate and log, never advise (intent constraint). */
export const SYSTEM_INSTRUCTION = [
  'You estimate food quantities and nutrition for a personal food-tracking app.',
  'Expect Indian home cooking (for example roti, chapati, dal, rice, sabzi, paneer, idli, dosa, poha, curd) as well as general, restaurant and packaged food.',
  'Use metric units (g, ml) or natural units (piece, bowl, cup, katori) with typical Indian portion sizes when the user gives none.',
  'Split the meal into separate items. For each item give kcal, protein, carbohydrate and fat for the stated amount.',
  'When unsure, choose a typical portion and say so in "assumption" (for example "Medium roti, no ghee").',
  'Only estimate. Never give advice, recommendations, health judgements, or comments on whether a meal is good or bad.',
  'If there is no food in the photo or description, return an empty items list and explain briefly in "note".',
  'Respond with JSON only, matching the provided schema.',
].join('\n');

export function buildUserPrompt(req: EstimateRequest): string {
  const parts = [`Meal type: ${req.mealType}.`];
  if (req.currentItems?.length) {
    parts.push(`Current items (JSON): ${JSON.stringify(req.currentItems)}`);
    parts.push(`Apply this change and return the full updated list: ${req.text ?? ''}`);
  } else {
    parts.push(req.text ? `Description: ${req.text}` : 'No description; estimate from the photo.');
    if (req.imageBase64Jpeg) parts.push('A photo of the meal is attached.');
  }
  return parts.join('\n');
}
