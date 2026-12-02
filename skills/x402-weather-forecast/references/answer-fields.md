# Weather answer fields

Common to every route: `request_id`, `generated_at`, `source`, `location` (`lat`, `lon`, `name`, `country`, `country_code`, `admin1`, `alternatives`), `cached`, `data_age_s`, `payer`, `timezone`, `utc_offset_seconds`.

`current` block (`/weather/current`, `/weather/now`): `temp_c`, `feels_like_c`, `humidity_pct`, `wind_kmh`, `condition`, `condition_code` (WMO code as a string), `observed_at` (local) and `observed_at_utc`, then `pressure_hpa`, `cloud_cover_pct`, `wind_dir_deg`, `wind_gust_kmh`, `precipitation_mm`, `uv_index`, `is_day`, `dew_point_c`, `visibility_m`.

`/weather/current` adds `forecast` (`hourly` for 24 hours, `daily` for 7 days), `air_quality`, `solar`, `alerts[]` (each with `code`, `severity`, `message`) and `astronomy` (`sunrise`, `sunset`, `solar_noon`, `day_length_h`, `moonrise`, `moonset`, `moon_phase`, `moon_phase_name`, `moon_illumination_pct`). `/weather/now` adds `today` (min, max, sunrise, sunset) and an air-quality snapshot.

`/weather/air-quality`: `aqi_european`, `aqi_us`, `pm2_5`, `pm10`, `ozone`, `no2`, `so2`, `co`, pollen fields where available.

`/weather/solar`: radiation in W/m2 (shortwave, direct, diffuse, direct normal) and sunshine duration.

`/weather/agriculture`: soil moisture and soil temperature by depth, `evapotranspiration_mm`, vapour pressure deficit, frost risk.

`/weather/historical`: `range` (`start`, `end`) and `daily[]` with the date, minimum and maximum temperature and precipitation sum.

The free example of each answer is in `/openapi.json` (response 200 of the route). Field availability depends on the place and the date: a block can be shorter for coordinates than for a city.
