/** Single hourly air quality forecast data point. */
export interface HourlyForecastPoint {
  /** ISO timestamp or HH:mm string. */
  time: string;
  hourLabel: string;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2?: number;
  ozone?: number;
}

/** Live or manually entered hyperlocal air quality snapshot and 24-hour forecast. */
export interface AirQualityData {
  usAqi: number;
  europeanAqi?: number;
  pm25: number;
  pm10: number;
  no2?: number;
  ozone?: number;
  hourly: HourlyForecastPoint[];
  source: 'Open-Meteo Air Quality API' | 'Manual Entry';
  /** ISO timestamp indicating when readings were captured. */
  fetchedAt: string;
  timezone?: string;
}
