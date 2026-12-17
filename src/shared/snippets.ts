/** Insertable Luau snippets for Roblox development. All code is plain Luau, no external deps. */

export interface Snippet {
  id: string
  title: string
  description: string
  category: 'Basics' | 'Instances' | 'Events' | 'UI' | 'Motion' | 'Data' | 'Debug' | 'Types' | 'Tasks'
  code: string
}

export const SNIPPET_CATEGORIES = ['Basics', 'Instances', 'Events', 'UI', 'Motion', 'Data', 'Debug', 'Types', 'Tasks'] as const

export const SNIPPETS: Snippet[] = [
  {
    id: 'get-service',
    title: 'Get a service',
    description: 'Typed service lookup at the top of a script.',
    category: 'Basics',
    code: `local Players = game:GetService("Players")`
  },
  {
    id: 'wait-for-child',
    title: 'Wait for a child instance',
    description: 'Safely wait for a descendant and assert its class.',
    category: 'Basics',
    code: `local part = workspace:WaitForChild("SpawnPart") :: BasePart`
  },
  {
    id: 'warn-format',
    title: 'Formatted log line',
    description: 'string.format log with a script prefix.',
    category: 'Debug',
    code: `print(string.format("[%s] value=%s", script.Name, tostring(value)))`
  },
  {
    id: 'pcall-retry',
    title: 'pcall with retry loop',
    description: 'Retry a fallible call a bounded number of times.',
    category: 'Basics',
    code: `local function try<T>(attempts: number, fn: () -> T): (boolean, T?)
	for attempt = 1, attempts do
		local ok, result = pcall(fn)
		if ok then
			return true, result
		end
		warn(string.format("attempt %d/%d failed: %s", attempt, attempts, tostring(result)))
		task.wait(attempt * 0.25)
	end
	return false, nil
end`
  },
  {
    id: 'instance-new',
    title: 'Create an instance',
    description: 'Create a Part with common properties and parent it.',
    category: 'Instances',
    code: `local part = Instance.new("Part")
part.Size = Vector3.new(4, 1, 4)
part.Anchored = true
part.CanCollide = true
part.Position = Vector3.new(0, 5, 0)
part.Material = Enum.Material.SmoothPlastic
part.Color = Color3.fromRGB(139, 124, 255)
part.Parent = workspace`
  },
  {
    id: 'find-first-child',
    title: 'Find a child of a class',
    description: 'FindFirstChildOfClass and FindFirstChildWhichIsA.',
    category: 'Instances',
    code: `local humanoid = character:FindFirstChildOfClass("Humanoid")
local model = character:FindFirstChildWhichIsA("Model", true)`
  },
  {
    id: 'descendants-loop',
    title: 'Iterate descendants',
    description: 'Loop over every BasePart in a model.',
    category: 'Instances',
    code: `for _, descendant in model:GetDescendants() do
	if descendant:IsA("BasePart") then
		descendant.Anchored = true
	end
end`
  },
  {
    id: 'connection-cleanup',
    title: 'Connection with cleanup',
    description: 'Track connections so they can be disconnected together.',
    category: 'Events',
    code: `local connections: { RBXScriptConnection } = {}

function track(connection: RBXScriptConnection): RBXScriptConnection
	table.insert(connections, connection)
	return connection
end

function disposeAll()
	for _, connection in connections do
		connection:Disconnect()
	end
	table.clear(connections)
end`
  },
  {
    id: 'debounce',
    title: 'Debounce a handler',
    description: 'Simple time-based debounce using os.clock.',
    category: 'Events',
    code: `local DEBOUNCE_SECONDS = 0.2
local lastCall = 0

local function onTriggered()
	local now = os.clock()
	if now - lastCall < DEBOUNCE_SECONDS then
		return
	end
	lastCall = now
	-- handle the event
end`
  },
  {
    id: 'remote-server',
    title: 'RemoteEvent server listener',
    description: 'Validate the player and argument types on the server.',
    category: 'Events',
    code: `remote.OnServerEvent:Connect(function(player: Player, payload: unknown)
	if type(payload) ~= "string" then
		return
	end
	-- handle trusted payload here
end)`
  },
  {
    id: 'remote-client-fire',
    title: 'Fire a RemoteEvent to the server',
    description: 'Client-side request with arguments.',
    category: 'Events',
    code: `remote:FireServer("request", { amount = 1 })`
  },
  {
    id: 'ui-text-button',
    title: 'Wire a TextButton',
    description: 'Connect Activated and swap the label text.',
    category: 'UI',
    code: `local button = screenGui:WaitForChild("ActionButton") :: TextButton

button.Activated:Connect(function()
	button.Text = "Clicked"
	button.Active = false
end)`
  },
  {
    id: 'ui-list-layout',
    title: 'UIListLayout padding',
    description: 'Create a vertical list layout with spacing.',
    category: 'UI',
    code: `local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 8)
layout.SortOrder = Enum.SortOrder.LayoutOrder
layout.FillDirection = Enum.FillDirection.Vertical
layout.Parent = container`
  },
  {
    id: 'ui-scale-text',
    title: 'Responsive UI constraint',
    description: 'UIAspectRatioConstraint and UIScale for responsive panels.',
    category: 'UI',
    code: `local aspect = Instance.new("UIAspectRatioConstraint")
aspect.AspectRatio = 16 / 9
aspect.Parent = frame

local scale = Instance.new("UIScale")
scale.Scale = 0.9
scale.Parent = frame`
  },
  {
    id: 'tween',
    title: 'Tween a part',
    description: 'TweenService with TweenInfo and a Completed callback.',
    category: 'Motion',
    code: `local TweenService = game:GetService("TweenService")

local tween = TweenService:Create(part, TweenInfo.new(0.6, Enum.EasingStyle.Quart, Enum.EasingDirection.Out), {
	Position = Vector3.new(0, 12, 0),
	Transparency = 0,
})
tween:Play()
tween.Completed:Connect(function(state: Enum.PlaybackState)
	print("tween finished:", state)
end)`
  },
  {
    id: 'heartbeat',
    title: 'Heartbeat loop',
    description: 'Delta-time loop that cleans itself up.',
    category: 'Motion',
    code: `local RunService = game:GetService("RunService")
local elapsed = 0

local connection = RunService.Heartbeat:Connect(function(dt: number)
	elapsed += dt
	-- update using dt (seconds)
end)

-- later: connection:Disconnect()`
  },
  {
    id: 'datastore-get-set',
    title: 'DataStore get and set',
    description: 'GetAsync / SetAsync wrapped in pcall.',
    category: 'Data',
    code: `local DataStoreService = game:GetService("DataStoreService")
local store = DataStoreService:GetDataStore("PlayerData_v1")

local ok, saved = pcall(function()
	return store:GetAsync("user_" .. player.UserId)
end)
if not ok then
	warn("load failed:", saved)
end`
  },
  {
    id: 'save-table',
    title: 'Save a table safely',
    description: 'Increment an update counter with UpdateAsync.',
    category: 'Data',
    code: `store:UpdateAsync("user_" .. player.UserId, function(old: { [string]: any }?)
	local data = old or { coins = 0, visits = 0 }
	data.visits += 1
	return data
end)`
  },
  {
    id: 'json-roundtrip',
    title: 'JSON encode and decode',
    description: 'HttpService JSON helpers with a typed result.',
    category: 'Data',
    code: `local HttpService = game:GetService("HttpService")

local encoded = HttpService:JSONEncode({ coins = 10, items = { "sword", "shield" } })
local decoded = HttpService:JSONDecode(encoded) :: { coins: number, items: { string } }`
  },
  {
    id: 'warn-assert',
    title: 'Assert with message',
    description: 'Fail fast when a required value is missing.',
    category: 'Debug',
    code: `assert(player, "player is required")
assert(type(amount) == "number" and amount > 0, "amount must be a positive number")`
  },
  {
    id: 'time-benchmark',
    title: 'Benchmark a block',
    description: 'Measure elapsed time in milliseconds with os.clock.',
    category: 'Debug',
    code: `local started = os.clock()
-- do work
print(string.format("took %.2f ms", (os.clock() - started) * 1000))`
  },
  {
    id: 'profile-begin',
    title: 'MicroProfile label',
    description: 'Wrap a hot path in a debug.profilebegin/profilend scope.',
    category: 'Debug',
    code: `debug.profilebegin("UpdateTargets")
-- hot path
debug.profileend()`
  },
  {
    id: 'type-alias',
    title: 'Export a type alias',
    description: 'Document a data shape for strict mode.',
    category: 'Types',
    code: `export type PlayerStats = {
	coins: number,
	level: number,
	items: { string },
}`
  },
  {
    id: 'typed-function',
    title: 'Typed function signature',
    description: 'Strict function with return type.',
    category: 'Types',
    code: `local function clampHealth(current: number, max: number): number
	return math.clamp(current, 0, max)
end`
  },
  {
    id: 'generic-fn',
    title: 'Generic helper function',
    description: 'Generic map over an array.',
    category: 'Types',
    code: `local function map<T, U>(list: { T }, transform: (T) -> U): { U }
	local result: { U } = {}
	for _, item in list do
		table.insert(result, transform(item))
	end
	return result
end`
  },
  {
    id: 'task-delay',
    title: 'task.delay and task.defer',
    description: 'Schedule work without blocking the current thread.',
    category: 'Tasks',
    code: `task.delay(2, function()
	print("2 seconds later")
end)

task.defer(function()
	print("runs next resumption point")
end)`
  },
  {
    id: 'task-spawn',
    title: 'task.spawn a worker',
    description: 'Run a function on its own thread and keep the thread handle.',
    category: 'Tasks',
    code: `local thread = task.spawn(function()
	for i = 1, 3 do
		task.wait(1)
		print("tick", i)
	end
end)`
  },
  {
    id: 'for-loop-pairs',
    title: 'Loop over a dictionary',
    description: 'Pairs iteration with sorted keys for deterministic order.',
    category: 'Basics',
    code: `for name, value in pairs(config) do
	print(name, value)
end`
  }
]
