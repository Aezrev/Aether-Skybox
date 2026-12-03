import { formatHour, robloxLighting } from '../model/dayCycle';
import type { SkyProject } from '../model/schema';
import { ROBLOX_FACES, faceFileName } from './faces';

export interface CyclePhase {
  hour: number;
  name: string;
  folder: string;
}

const LIGHTING_STEPS = 48;

function luaNumber(value: number) {
  return Number(value.toFixed(4)).toString();
}

/** A LocalScript that swaps the exported skies and blends Lighting as Lighting.ClockTime changes. */
export function dayCycleScript(project: SkyProject, phases: readonly CyclePhase[], bakedSun: boolean) {
  const { latitude, sunriseAzimuth } = project.dayCycle;
  const phaseEntries = phases.map((phase) => {
    const faces = ROBLOX_FACES.map((face) => `            ${face.property} = "", -- ${phase.folder}/${faceFileName(face)}`).join('\n');
    return `    {
        name = "${phase.name}", hour = ${luaNumber(phase.hour)}, -- ${formatHour(phase.hour)}
        sky = {
${faces}
        },
    },`;
  }).join('\n');
  const lightingEntries = Array.from({ length: LIGHTING_STEPS }, (_, index) => {
    const values = robloxLighting(project, (index * 24) / LIGHTING_STEPS);
    return `    { hour = ${luaNumber(values.hour)}, Brightness = ${luaNumber(values.brightness)}, Ambient = "${values.ambient}", OutdoorAmbient = "${values.outdoorAmbient}", ColorShift_Top = "${values.colorShiftTop}", FogColor = "${values.fogColor}" },`;
  }).join('\n');

  return `-- Aether day/night cycle for "${project.title.replace(/[\\"\n]/g, '')}".
-- Put this LocalScript in StarterPlayer > StarterPlayerScripts. It reads
-- Lighting.ClockTime, so advance ClockTime from a server Script and every
-- client follows. Fill in the image asset ID for every face first.

local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local ContentProvider = game:GetService("ContentProvider")

-- The sun is ${bakedSun ? 'painted into the sky images, so Roblox\'s own sun and moon are hidden' : 'left to Roblox, which draws its own sun and moon over the sky'}.
local BAKED_SUN = ${bakedSun}
-- The sky images were rendered for this latitude and sunrise direction.
local LATITUDE = ${luaNumber(latitude)}
local SUNRISE_AZIMUTH = ${luaNumber(sunriseAzimuth)}
-- Set to false to keep Lighting colors and brightness under your own control.
local BLEND_LIGHTING = true

local phases = {
${phaseEntries}
}

-- Lighting keyframes every ${24 / LIGHTING_STEPS * 60} minutes. Colors are hex strings.
local lightingKeys = {
${lightingEntries}
}

local contentIds = {}
for _, phase in ipairs(phases) do
    for property, id in pairs(phase.sky) do
        assert(string.match(id, "^%d+$"), "Set the numeric image asset ID for " .. phase.name .. " " .. property)
        phase.sky[property] = "rbxassetid://" .. id
        table.insert(contentIds, phase.sky[property])
    end
end
for _, key in ipairs(lightingKeys) do
    for _, property in ipairs({ "Ambient", "OutdoorAmbient", "ColorShift_Top", "FogColor" }) do
        key[property] = Color3.fromHex(key[property])
    end
end

local sky = Lighting:FindFirstChildOfClass("Sky") or Instance.new("Sky")
sky.CelestialBodiesShown = not BAKED_SUN
sky.StarCount = 0
sky.SkyboxOrientation = Vector3.zero
sky.Parent = Lighting
Lighting.GeographicLatitude = LATITUDE

-- Load every face up front so a phase change does not show a blank sky.
task.spawn(function()
    local images = {}
    for _, id in ipairs(contentIds) do
        local image = Instance.new("Decal")
        image.Texture = id
        table.insert(images, image)
    end
    ContentProvider:PreloadAsync(images)
end)

local function hourDistance(a, b)
    local d = math.abs(a - b) % 24
    return math.min(d, 24 - d)
end

local function nearestPhase(hour)
    local best, bestDistance = phases[1], math.huge
    for _, phase in ipairs(phases) do
        local distance = hourDistance(hour, phase.hour)
        if distance < bestDistance then
            best, bestDistance = phase, distance
        end
    end
    return best
end

local function blendLighting(hour)
    local count = #lightingKeys
    local step = 24 / count
    local position = (hour % 24) / step
    local index = math.floor(position)
    local t = position - index
    local a = lightingKeys[index % count + 1]
    local b = lightingKeys[(index + 1) % count + 1]
    Lighting.Brightness = a.Brightness + (b.Brightness - a.Brightness) * t
    Lighting.Ambient = a.Ambient:Lerp(b.Ambient, t)
    Lighting.OutdoorAmbient = a.OutdoorAmbient:Lerp(b.OutdoorAmbient, t)
    Lighting.ColorShift_Top = a.ColorShift_Top:Lerp(b.ColorShift_Top, t)
    Lighting.FogColor = a.FogColor:Lerp(b.FogColor, t)
end

-- Same sun model Aether used to render the sky: an equinox day at LATITUDE.
local function expectedSunDirection(hour)
    local hourAngle = math.rad((hour - 12) * 15)
    local phi = math.rad(LATITUDE)
    local rise = math.rad(SUNRISE_AZIMUTH)
    local east = Vector3.new(math.sin(rise), 0, -math.cos(rise))
    local north = Vector3.new(-math.cos(rise), 0, -math.sin(rise))
    local s, c = -math.sin(hourAngle), math.cos(hourAngle)
    return (east * s - north * (c * math.sin(phi)) + Vector3.yAxis * (c * math.cos(phi))).Unit
end

-- Warn once if Roblox's sun and the painted sky disagree by more than 15°.
local function checkSunAlignment()
    local expected = expectedSunDirection(Lighting.ClockTime)
    local actual = Lighting:GetSunDirection()
    local angle = math.deg(math.acos(math.clamp(expected:Dot(actual), -1, 1)))
    if angle > 15 then
        warn(string.format(
            "Aether: Roblox's sun is %.0f° from the sky's sun at %.2f h. Roblox sun %s, sky sun %s. Adjust Sunrise direction or Latitude in Aether and export again.",
            angle, Lighting.ClockTime, tostring(actual), tostring(expected)))
    end
end

local currentPhase, lastClock = nil, nil
local function update()
    local clock = Lighting.ClockTime
    if clock == lastClock then return end
    lastClock = clock
    local phase = nearestPhase(clock)
    if phase ~= currentPhase then
        currentPhase = phase
        for property, id in pairs(phase.sky) do
            sky[property] = id
        end
    end
    if BLEND_LIGHTING then blendLighting(clock) end
end

update()
checkSunAlignment()
RunService.RenderStepped:Connect(update)
`;
}
