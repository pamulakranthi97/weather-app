 
// ============================================
// WEATHER APP
// Current weather + hourly + 7-day forecast
// ============================================

// Replace this placeholder with your regenerated API key.
// Do not commit a real key to a public GitHub repository.
const API_KEY = "39985e1bef6e2f930389367841b07cf2";

// Application state
let currCity = "guntur";
let units = "metric";
let requestId = 0;

// DOM elements
const city = document.querySelector(".weather__city");
const datetime = document.querySelector(".weather__datetime");
const weatherForecast = document.querySelector(".weather__forecast");
const weatherTemperature = document.querySelector(".weather__temperature");
const weatherIcon = document.querySelector(".weather__icon");
const weatherMinMax = document.querySelector(".weather__minmax");
const weatherRealfeel = document.querySelector(".weather__realfeel");
const weatherHumidity = document.querySelector(".weather__humidity");
const weatherWind = document.querySelector(".weather__wind");
const weatherPressure = document.querySelector(".weather__pressure");

const searchForm = document.querySelector(".weather__search");
const searchInput = document.querySelector(".weather__searchform");
const celsiusButton = document.querySelector(".weather_unit_celsius");
const fahrenheitButton = document.querySelector(".weather_unit_farenheit");

const hourlyForecast = document.querySelector("#hourly-forecast");
const dailyForecast = document.querySelector("#daily-forecast");
const appMessage = document.querySelector("#app-message");

// ============================================
// SEARCH
// ============================================

searchForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const value = searchInput.value.trim();

    if (!value) {
        searchInput.focus();
        return;
    }

    currCity = value;
    await getWeather();
});

// ============================================
// TEMPERATURE UNIT SWITCHING
// ============================================

celsiusButton.addEventListener("click", async () => {
    if (units !== "metric") {
        units = "metric";
        updateUnitButtons();
        await getWeather();
    }
});

fahrenheitButton.addEventListener("click", async () => {
    if (units !== "imperial") {
        units = "imperial";
        updateUnitButtons();
        await getWeather();
    }
});

function updateUnitButtons() {
    celsiusButton.classList.toggle("active", units === "metric");
    fahrenheitButton.classList.toggle("active", units === "imperial");

    celsiusButton.setAttribute(
        "aria-pressed",
        String(units === "metric")
    );

    fahrenheitButton.setAttribute(
        "aria-pressed",
        String(units === "imperial")
    );
}

function temperatureSymbol() {
    return units === "metric" ? "°C" : "°F";
}

function roundTemperature(value) {
    return `${Math.round(value)}${temperatureSymbol()}`;
}

// ============================================
// DATE AND TIME HELPERS
// ============================================

function convertCountryCode(code) {
    try {
        return new Intl.DisplayNames(["en"], {
            type: "region"
        }).of(code) || code;
    } catch {
        return code || "";
    }
}

function convertTimeStamp(timestamp, timezoneOffset) {
    // Shift UTC by the city's offset, then format the shifted
    // timestamp in UTC to avoid using the visitor's time zone.
    const localDate = new Date(
        (timestamp + timezoneOffset) * 1000
    );

    return localDate.toLocaleString("en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "UTC"
    });
}

function getCityLocalTimeString(weatherData) {
    // Produces YYYY-MM-DDTHH:mm in the selected city's local time.
    // Open-Meteo returns local wall-clock times when timezone=auto.
    return new Date(
        (weatherData.dt + weatherData.timezone) * 1000
    ).toISOString().slice(0, 16);
}

function formatHour(timeString) {
    const hour = Number(timeString.slice(11, 13));
    const minute = timeString.slice(14, 16);
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return minute === "00"
        ? `${displayHour} ${period}`
        : `${displayHour}:${minute} ${period}`;
}

function formatDay(dateString, index) {
    if (index === 0) return "Today";
    if (index === 1) return "Tomorrow";

    // Use UTC to avoid shifting a calendar date.
    const date = new Date(`${dateString}T12:00:00Z`);

    return date.toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "UTC"
    });
}

// ============================================
// WEATHER CODE HELPERS (OPEN-METEO)
// ============================================

function getWeatherDescription(code) {
    if (code === 0) return "Clear sky";
    if (code === 1) return "Mainly clear";
    if (code === 2) return "Partly cloudy";
    if (code === 3) return "Overcast";

    if ([45, 48].includes(code)) return "Fog";
    if ([51, 53, 55].includes(code)) return "Drizzle";
    if ([56, 57].includes(code)) return "Freezing drizzle";
    if ([61, 63, 65].includes(code)) return "Rain";
    if ([66, 67].includes(code)) return "Freezing rain";
    if ([71, 73, 75].includes(code)) return "Snow";
    if (code === 77) return "Snow grains";
    if ([80, 81, 82].includes(code)) return "Rain showers";
    if ([85, 86].includes(code)) return "Snow showers";
    if ([95, 96, 99].includes(code)) return "Thunderstorm";

    return "Unknown conditions";
}

function getWeatherEmoji(code, isDay = true) {
    if (code === 0) return isDay ? "☀️" : "🌙";
    if ([1, 2].includes(code)) return isDay ? "🌤️" : "☁️";
    if (code === 3) return "☁️";
    if ([45, 48].includes(code)) return "🌫️";
    if ([51, 53, 55, 56, 57].includes(code)) return "🌦️";

    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
        return "🌧️";
    }

    if ([71, 73, 75, 77, 85, 86].includes(code)) {
        return "❄️";
    }

    if ([95, 96, 99].includes(code)) return "⛈️";

    return "🌡️";
}

// ============================================
// LOADING AND ERROR STATES
// ============================================

function showLoading() {
    appMessage.textContent = `Loading weather for ${currCity}...`;

    hourlyForecast.innerHTML =
        '<p class="forecast-loading">Loading hourly forecast...</p>';

    dailyForecast.innerHTML =
        '<p class="forecast-loading">Loading 7-day forecast...</p>';
}

function showForecastError(message) {
    hourlyForecast.innerHTML =
        `<p class="forecast-error">${message}</p>`;

    dailyForecast.innerHTML =
        `<p class="forecast-error">${message}</p>`;
}

// ============================================
// FETCH CURRENT WEATHER
// ============================================

async function getWeather() {
    const thisRequest = ++requestId;

    if (
        !API_KEY ||
        API_KEY === "YOUR_NEW_OPENWEATHERMAP_API_KEY"
    ) {
        appMessage.textContent =
            "Add your OpenWeatherMap API key in weather.js first.";

        showForecastError("Weather data has not been configured.");
        return;
    }

    showLoading();

    try {
        const url =
            "https://api.openweathermap.org/data/2.5/weather" +
            `?q=${encodeURIComponent(currCity)}` +
            `&appid=${API_KEY}&units=${units}`;

        const response = await fetch(url);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to find this city."
            );
        }

        // Ignore outdated results if another search was made.
        if (thisRequest !== requestId) return;

        renderCurrentWeather(data);
        appMessage.textContent = "";

        // Fetch forecasts for the coordinates returned by the API.
        await getForecast(data, thisRequest);

    } catch (error) {
        if (thisRequest !== requestId) return;

        console.error("Current weather error:", error);

        appMessage.textContent =
            `Could not load weather: ${error.message}`;

        weatherTemperature.textContent = "--";
        weatherIcon.innerHTML = "";
        weatherForecast.textContent = "";
        weatherMinMax.innerHTML = "";

        weatherRealfeel.textContent = "--";
        weatherHumidity.textContent = "--";
        weatherWind.textContent = "--";
        weatherPressure.textContent = "--";

        showForecastError(
            "Check the city name, internet connection, and API key."
        );
    }
}

// ============================================
// DISPLAY CURRENT WEATHER
// ============================================

function renderCurrentWeather(data) {
    city.textContent =
        `${data.name}, ${convertCountryCode(data.sys.country)}`;

    datetime.textContent = convertTimeStamp(
        data.dt,
        data.timezone
    );

    weatherForecast.textContent = data.weather[0].description;

    weatherTemperature.textContent =
        roundTemperature(data.main.temp);

    const iconCode = data.weather[0].icon;

    const iconImage = document.createElement("img");
    iconImage.src =
        `https://openweathermap.org/img/wn/${iconCode}@4x.png`;

    iconImage.alt = data.weather[0].description;
    weatherIcon.replaceChildren(iconImage);

    weatherMinMax.innerHTML = `
        <p>Min: ${roundTemperature(data.main.temp_min)}</p>
        <p>Max: ${roundTemperature(data.main.temp_max)}</p>
    `;

    weatherRealfeel.textContent =
        roundTemperature(data.main.feels_like);

    weatherHumidity.textContent = `${data.main.humidity}%`;

    weatherWind.textContent =
        `${data.wind.speed} ${units === "imperial" ? "mph" : "m/s"}`;

    weatherPressure.textContent = `${data.main.pressure} hPa`;

    updateUnitButtons();
}

// ============================================
// FETCH HOURLY AND DAILY FORECASTS
// ============================================

async function getForecast(weatherData, thisRequest) {
    const temperatureUnit =
        units === "imperial" ? "fahrenheit" : "celsius";

    const windSpeedUnit =
        units === "imperial" ? "mph" : "ms";

    const params = new URLSearchParams({
        latitude: weatherData.coord.lat,
        longitude: weatherData.coord.lon,

        hourly: [
            "temperature_2m",
            "precipitation_probability",
            "weather_code",
            "is_day"
        ].join(","),

        daily: [
            "weather_code",
            "temperature_2m_max",
            "temperature_2m_min"
        ].join(","),

        temperature_unit: temperatureUnit,
        wind_speed_unit: windSpeedUnit,
        timezone: "auto",
        forecast_days: "7"
    });

    try {
        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?${params}`
        );

        if (!response.ok) {
            throw new Error("Forecast service is unavailable.");
        }

        const data = await response.json();

        if (thisRequest !== requestId) return;

        renderHourlyForecast(
            data.hourly,
            getCityLocalTimeString(weatherData)
        );

        renderDailyForecast(data.daily);

    } catch (error) {
        if (thisRequest !== requestId) return;

        console.error("Forecast error:", error);

        hourlyForecast.innerHTML =
            '<p class="forecast-error">Unable to load hourly forecast. Try again later.</p>';

        dailyForecast.innerHTML =
            '<p class="forecast-error">Unable to load 7-day forecast. Try again later.</p>';
    }
}

// ============================================
// RENDER NEXT 24 HOURS
// ============================================

function renderHourlyForecast(hourly, localNow) {
    if (!hourly || !hourly.time || !hourly.time.length) {
        hourlyForecast.innerHTML =
            '<p class="forecast-error">No hourly forecast available.</p>';
        return;
    }

    // Open-Meteo returns local timestamps for timezone=auto.
    // Compare those strings against the selected city's local time,
    // not the visitor's computer time zone.
    let startIndex = hourly.time.findIndex(
        time => time >= localNow
    );

    if (startIndex === -1) {
        hourlyForecast.innerHTML =
            '<p class="forecast-error">No upcoming hourly data available.</p>';
        return;
    }

    const endIndex = Math.min(
        startIndex + 24,
        hourly.time.length
    );

    const fragment = document.createDocumentFragment();

    for (let i = startIndex; i < endIndex; i++) {
        const card = document.createElement("article");
        card.className = "hourly-card";

        const time = document.createElement("p");
        time.className = "hourly-time";
        time.textContent = i === startIndex
            ? "Next hour"
            : formatHour(hourly.time[i]);

        const icon = document.createElement("div");
        icon.className = "hourly-weather-icon";
        icon.setAttribute("role", "img");
        icon.setAttribute(
            "aria-label",
            getWeatherDescription(hourly.weather_code[i])
        );

        icon.textContent = getWeatherEmoji(
            hourly.weather_code[i],
            hourly.is_day[i] === 1
        );

        const temp = document.createElement("p");
        temp.className = "hourly-temp";
        temp.textContent =
            roundTemperature(hourly.temperature_2m[i]);

        card.append(time, icon, temp);

        const rainChance = hourly.precipitation_probability?.[i];

        if (rainChance !== null && rainChance !== undefined) {
            const rain = document.createElement("p");
            rain.className = "hourly-rain";
            rain.textContent = `💧 ${rainChance}%`;
            rain.title = "Probability of precipitation";

            card.appendChild(rain);
        }

        fragment.appendChild(card);
    }

    hourlyForecast.replaceChildren(fragment);
}

// ============================================
// RENDER 7-DAY FORECAST
// ============================================

function renderDailyForecast(daily) {
    if (!daily || !daily.time || !daily.time.length) {
        dailyForecast.innerHTML =
            '<p class="forecast-error">No daily forecast available.</p>';
        return;
    }

    const fragment = document.createDocumentFragment();

    daily.time.forEach((date, index) => {
        const card = document.createElement("article");
        card.className = "daily-card";

        const day = document.createElement("p");
        day.className = "daily-day";
        day.textContent = formatDay(date, index);

        const icon = document.createElement("div");
        icon.className = "daily-weather-icon";
        icon.setAttribute("role", "img");
        icon.setAttribute(
            "aria-label",
            getWeatherDescription(daily.weather_code[index])
        );
        icon.textContent = getWeatherEmoji(daily.weather_code[index]);

        const description = document.createElement("p");
        description.className = "daily-desc";
        description.textContent =
            getWeatherDescription(daily.weather_code[index]);

        const temperatures = document.createElement("div");
        temperatures.className = "daily-temps";

        const max = document.createElement("span");
        max.className = "daily-max";
        max.textContent =
            roundTemperature(daily.temperature_2m_max[index]);

        const min = document.createElement("span");
        min.className = "daily-min";
        min.textContent =
            roundTemperature(daily.temperature_2m_min[index]);

        temperatures.append(max, min);
        card.append(day, icon, description, temperatures);
        fragment.appendChild(card);
    });

    dailyForecast.replaceChildren(fragment);
}

// ============================================
// START THE APPLICATION
// ============================================

updateUnitButtons();
getWeather();
