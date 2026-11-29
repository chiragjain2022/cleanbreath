/**
 * @fileoverview Zod runtime validation schemas and type guards for external
 * Open-Meteo responses, server API payloads, and structured Gemini outputs.
 */

import { z } from 'zod';

import type { ChatMessage } from '../types/index.ts';

/** Runtime schema validating Open-Meteo `/v1/air-quality` JSON payloads. */
export const openMeteoAirQualitySchema = z.object({
  timezone: z.string().optional(),
  current: z
    .object({
      us_aqi: z.number().nullable().optional(),
      european_aqi: z.number().nullable().optional(),
      pm2_5: z.number().nullable().optional(),
      pm10: z.number().nullable().optional(),
      nitrogen_dioxide: z.number().nullable().optional(),
      ozone: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z
    .object({
      time: z.array(z.string()).optional(),
      us_aqi: z.array(z.number().nullable()).optional(),
      pm2_5: z.array(z.number().nullable()).optional(),
      pm10: z.array(z.number().nullable()).optional(),
      nitrogen_dioxide: z.array(z.number().nullable()).optional(),
      ozone: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});

/** Type derived from `openMeteoAirQualitySchema`. */
export type OpenMeteoAirQualityPayload = z.infer<typeof openMeteoAirQualitySchema>;

/** Runtime schema validating a single Open-Meteo Geocoding result entry. */
export const openMeteoGeocodingItemSchema = z.object({
  name: z.string().min(1),
  admin1: z.string().optional(),
  country: z.string().optional(),
  latitude: z.number().finite(),
  longitude: z.number().finite(),
});

/** Runtime schema validating Open-Meteo Geocoding search envelope. */
export const openMeteoGeocodingSchema = z.object({
  results: z.array(z.unknown()).optional(),
});

/** Runtime schema validating Nominatim reverse geocoding responses. */
export const nominatimReverseSchema = z.object({
  address: z
    .object({
      city: z.string().optional(),
      town: z.string().optional(),
      village: z.string().optional(),
      suburb: z.string().optional(),
      county: z.string().optional(),
      state_district: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
});

/** Runtime schema validating `/api/chat` response payloads. */
export const chatApiResponseSchema = z.object({
  reply: z.string().min(1),
  flaggedEmergency: z.boolean().optional(),
});

/** Runtime schema validating Gemini grounded local context JSON. */
export const groundedLocalContextSchema = z.object({
  summary: z.string().min(1),
  causes: z.array(z.string()).default([]),
  advisoryNote: z.string().default(''),
});

/** Type guard verifying an arbitrary value is a non-null plain record. */
export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Type guard verifying whether an array contains valid `ChatMessage` entries. */
export function isChatMessageArray(value: unknown): value is ChatMessage[] {
  if (!Array.isArray(value)) {
    return false;
  }
  return value.every(
    (entry) =>
      isPlainRecord(entry) &&
      typeof entry.id === 'string' &&
      (entry.role === 'user' || entry.role === 'assistant') &&
      typeof entry.text === 'string' &&
      typeof entry.timestamp === 'string'
  );
}
