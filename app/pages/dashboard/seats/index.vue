<template>
  <div class="p-4 space-y-6">
    <!-- Header -->
    <div class="flex items-center justify-between gap-3">
      <h1 class="min-w-0 truncate text-xl font-bold text-slate-800">{{ seatsTitle }}</h1>
      <div class="flex shrink-0 gap-2">
        <NuxtLink v-if="batches.length > 0" to="/dashboard/seats/batches" class="whitespace-nowrap rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
          Batches
        </NuxtLink>
        <NuxtLink to="/dashboard/seats/manage" class="whitespace-nowrap rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
          Edit seats
        </NuxtLink>
      </div>
    </div>

    <!-- No seats yet: set them all up in one step -->
    <section v-if="noSeatsYet" class="rounded-[32px] border border-slate-200 bg-white p-6 sm:p-8">
      <span class="flex h-12 w-12 items-center justify-center rounded-full bg-primary-100 text-primary-700">
        <svg class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
      </span>
      <h2 class="mt-4 text-2xl font-extrabold tracking-tight text-slate-800">Set up your seat map</h2>
      <p class="mt-1 text-slate-600">Tell us how many seats you have. We'll number them 1, 2, 3… and show which are free and who sits where.</p>
      <form class="mt-5 space-y-4" @submit.prevent="quickSetup">
        <AppInput v-model="setupCount" type="number" inputmode="numeric" min="1" max="300" label="How many seats?" placeholder="e.g. 50" />
        <p v-if="setupError" class="rounded-2xl bg-danger-100 p-3 text-sm text-danger-700">{{ setupError }}</p>
        <AppButton type="submit" size="lg" class="w-full" :loading="settingUp">Create {{ Number(setupCount) > 0 ? Number(setupCount) : "" }} seats</AppButton>
      </form>
      <p class="mt-4 text-sm text-slate-600">
        After this, tap any seat to give it to a {{ memberWord }}. Need seat names like A1, B1 or morning and evening shifts?
        <NuxtLink to="/dashboard/seats/manage" class="font-semibold text-primary-700 hover:underline">Set up seats in detail</NuxtLink>
      </p>
    </section>

    <template v-else>

    <!-- Batch Tabs (if org has batches) -->
    <div v-if="batches.length > 0" class="flex gap-2 overflow-x-auto pb-1">
      <button
        v-for="batch in activeBatches"
        :key="batch.id"
        class="shrink-0 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors"
        :class="selectedBatchId === batch.id
          ? 'bg-primary-600 text-white'
          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'"
        @click="selectBatch(batch.id)"
      >
        {{ batch.name }}
        <span v-if="batch.startTime" class="text-xs opacity-75 ml-1">
          ({{ batch.startTime }}<span v-if="batch.endTime">-{{ batch.endTime }}</span>)
        </span>
      </button>
    </div>

    <!-- Seat Grid -->
    <AppCard class="!p-3 sm:!p-5">
      <div class="mb-3 flex items-start justify-between gap-2">
        <div class="min-w-0">
          <h2 class="text-lg font-bold leading-tight text-slate-800" data-testid="seat-summary">
            {{ stats.free }} free <span class="font-medium text-slate-600">· {{ stats.taken }} taken</span>
          </h2>
          <p class="mt-0.5 text-xs text-slate-600">
            {{ stats.total }} seats<template v-if="stats.occupied > 0"> · {{ stats.occupied }} here now<template v-if="stats.maleOccupied || stats.femaleOccupied"> ({{ [stats.maleOccupied ? `${stats.maleOccupied} male` : "", stats.femaleOccupied ? `${stats.femaleOccupied} female` : ""].filter(Boolean).join(", ") }})</template></template>
          </p>
        </div>
        <div class="flex rounded-full bg-slate-100 p-0.5 text-xs font-semibold" role="tablist" aria-label="Seat view">
          <button
            v-for="v in (['map', 'cards'] as const)"
            :key="v"
            role="tab"
            :aria-selected="seatView === v"
            class="rounded-full px-3 py-1"
            :class="seatView === v ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600'"
            @click="setSeatView(v)"
          >
            {{ v === 'map' ? 'Map' : 'Cards' }}
          </button>
        </div>
      </div>
      <!-- Colour seat map: one tile per seat, coloured by who's in it -->
      <div v-if="seatView === 'map' && !loading && filteredSeats.length > 0">
        <div class="mb-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-700">
          <span v-for="l in mapLegend" :key="l.key" class="inline-flex items-center gap-1.5">
            <span class="h-3 w-3 rounded" :class="l.swatch" />{{ l.label }} ({{ mapCounts[l.key] }})
          </span>
          <span v-if="stats.occupied > 0" class="inline-flex items-center gap-1.5">
            <span class="h-2 w-2 rounded-full bg-white ring-1 ring-emerald-700" />Here now
          </span>
        </div>
        <div class="grid grid-cols-6 gap-1.5 sm:grid-cols-10 lg:grid-cols-12">
          <button
            v-for="seat in filteredSeats"
            :key="seat.id"
            class="relative flex aspect-square min-w-0 flex-col items-center justify-center rounded-lg border text-center leading-none transition-transform active:scale-95"
            :class="MAP_STYLE[seatState(seat)].tile"
            :title="seatTitle(seat)"
            :aria-label="seatTitle(seat)"
            @click="handleSeatClick(seat)"
          >
            <span class="text-xs font-bold sm:text-sm">{{ seat.seatNumber }}</span>
            <span v-if="seatPerson(seat)" class="mt-0.5 w-full truncate px-0.5 text-[9px] font-medium opacity-90">{{ seatPerson(seat) }}</span>
            <span v-if="seat.isOccupied" class="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-white ring-1 ring-emerald-700" />
          </button>
        </div>
      </div>
      <template v-else>
      <div v-if="loading" class="text-center py-8">
        <p class="text-sm text-slate-600">Loading seats...</p>
      </div>
      <div v-else-if="seats.length === 0" class="text-center py-8">
        <AppEmptyState
          title="No seats found"
          description="Add seats on the Edit seats page"
        />
      </div>
      <div v-else-if="filteredSeats.length === 0" class="text-center py-8">
        <p class="text-sm text-slate-600">{{ searchQuery ? `No seats match "${searchQuery}"` : "No seats match these filters" }}</p>
      </div>
      <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-4">
        <SeatCard
          v-for="seat in filteredSeats"
          :key="seat.id"
          :seat="seat"
          :assigned-member="seat.assignedMember"
          :member-alert="seat.memberAlert"
          @click="handleSeatClick"
        />
      </div>
      </template>
    </AppCard>

    <!-- Search by Member Name -->
    <AppSearchBar
      v-model="searchQuery"
      placeholder="Search by name or seat number"
    />

    <!-- Filters (only show when no batch selected) -->
    <div v-if="!selectedBatchId">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
        :aria-expanded="showFilters"
        @click="showFilters = !showFilters"
      >
        <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3 5h18M6 12h12M10 19h4" /></svg>
        Filters<span v-if="activeFilterCount"> ({{ activeFilterCount }})</span>
      </button>
    <AppCard v-if="showFilters" class="mt-3">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <AppSelect
          v-model="statusFilter"
          label="Status"
          :options="[
            { value: 'all', label: 'All seats' },
            { value: 'free', label: 'Free' },
            { value: 'taken', label: 'Taken' },
          ]"
        />
        <div>
          <div class="flex items-center mb-1">
            <label class="block text-sm font-medium text-slate-700">Time Preference</label>
            <AppHelpIcon>
              Filter seats by the time of day they are designated for. "Flexible" means the seat can be used at any time. "All Day" means the seat is reserved for the full day.
            </AppHelpIcon>
          </div>
          <AppSelect
            v-model="timeFilter"
            :options="[
              { value: 'all', label: 'All Times' },
              { value: 'day', label: 'Day' },
              { value: 'evening', label: 'Evening' },
              { value: 'flexible', label: 'Flexible' },
              { value: 'all-day', label: 'All Day' },
            ]"
          />
        </div>
        <div v-if="currentOrg?.type === 'library'">
          <div class="flex items-center mb-1">
            <label class="block text-sm font-medium text-slate-700">Gender Preference</label>
            <AppHelpIcon>
              Filter seats reserved for a specific gender. "Any" means the seat has no gender restriction and can be assigned to anyone.
            </AppHelpIcon>
          </div>
          <AppSelect
            v-model="genderFilter"
            :options="[
              { value: 'all', label: 'All Genders' },
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'any', label: 'Any' },
            ]"
          />
        </div>
      </div>
    </AppCard>
    </div>

    <!-- Seat Details Modal -->
    <AppModal :open="showSeatModal" :title="`Seat ${selectedSeat?.seatNumber}`" @close="showSeatModal = false">
      <div v-if="selectedSeat" class="space-y-4">
        <!-- Seat Info -->
        <div v-if="selectedSeat.seatLabel || selectedSeat.timePreference || selectedSeat.genderPreference">
          <h3 class="text-sm font-medium text-slate-700 mb-2">Seat details</h3>
          <div class="space-y-1 text-sm">
            <p v-if="selectedSeat.seatLabel">
              <span class="text-slate-600">Label:</span>
              <span class="ml-2 text-slate-800">{{ selectedSeat.seatLabel }}</span>
            </p>
            <p v-if="selectedSeat.timePreference">
              <span class="text-slate-600">Time:</span>
              <span class="ml-2 text-slate-800 capitalize">{{ selectedSeat.timePreference }}</span>
            </p>
            <p v-if="selectedSeat.genderPreference">
              <span class="text-slate-600">Gender:</span>
              <span class="ml-2 text-slate-800 capitalize">{{ selectedSeat.genderPreference }}</span>
            </p>
          </div>
        </div>

        <!-- Assigned Member (batch mode) -->
        <div v-if="selectedSeat.assignedMember && !selectedSeat.isOccupied">
          <h3 class="text-sm font-medium text-slate-700 mb-2">Seat given to</h3>
          <div class="flex items-center justify-between">
            <div class="space-y-1 text-sm">
              <p>
                <span class="text-slate-600">Name:</span>
                <NuxtLink
                  :to="`/dashboard/members/${selectedSeat.assignedMember.memberId}`"
                  class="ml-2 text-primary-600 hover:text-primary-500"
                >
                  {{ selectedSeat.assignedMember.memberName }}
                </NuxtLink>
              </p>
            </div>
            <button
              type="button"
              class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
              title="Remove assignment"
              :disabled="removingAssignment"
              @click="handleRemoveAssignment"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Current Occupant -->
        <div v-if="selectedSeat.isOccupied && selectedSeat.currentOccupant">
          <h3 class="text-sm font-medium text-slate-700 mb-2">Current Occupant</h3>
          <div class="space-y-1 text-sm">
            <p>
              <span class="text-slate-600">Name:</span>
              <NuxtLink
                :to="`/dashboard/members/${selectedSeat.currentOccupant.memberId}`"
                class="ml-2 text-primary-600 hover:text-primary-500"
              >
                {{ selectedSeat.currentOccupant.memberName }}
              </NuxtLink>
            </p>
            <p>
              <span class="text-slate-600">Checked in:</span>
              <span class="ml-2 text-slate-800">{{ formatDateTime(selectedSeat.currentOccupant.checkedInAt) }}</span>
            </p>
          </div>
        </div>
        <div v-else-if="!selectedSeat.assignedMember">
          <p class="text-sm text-slate-600">This seat is free</p>
        </div>

        <!-- Assign Member Inline Form -->
        <div v-if="showAssignForm && !selectedSeat.isOccupied && !selectedSeat.assignedMember" class="space-y-3">
          <h3 class="text-sm font-medium text-slate-700">Assign Member to Seat</h3>
          <div class="relative">
            <AppInput
              v-model="memberSearchQuery"
              label="Search Member"
              placeholder="Type member name or phone..."
              @input="debouncedMemberSearch"
            />
            <!-- Search Results Dropdown -->
            <div
              v-if="memberSearchResults.length > 0 && memberSearchQuery.trim()"
              class="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto"
            >
              <button
                v-for="m in memberSearchResults"
                :key="m.id"
                type="button"
                class="w-full text-left px-3 py-2 text-sm hover:bg-primary-50 transition-colors"
                :class="selectedMemberId === m.id ? 'bg-primary-50 text-primary-700' : 'text-slate-800'"
                @click="selectMember(m)"
              >
                <span class="font-medium">{{ m.name }}</span>
                <span v-if="m.phone" class="text-slate-600 ml-2">{{ m.phone }}</span>
              </button>
            </div>
            <div
              v-else-if="memberSearchQuery.trim().length >= 2 && !searchingMembers && memberSearchResults.length === 0"
              class="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg px-3 py-2"
            >
              <p class="text-sm text-slate-600">No members found</p>
            </div>
          </div>
          <div v-if="selectedMemberName" class="flex items-center gap-2 bg-primary-50 rounded-lg px-3 py-2">
            <span class="text-sm text-primary-700 font-medium">{{ selectedMemberName }}</span>
            <button type="button" class="text-primary-500 hover:text-primary-700 text-xs" @click="clearSelectedMember">&times; Clear</button>
          </div>
          <div v-if="assignError" class="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <p class="text-sm text-red-700">{{ assignError }}</p>
          </div>
          <div class="flex gap-2">
            <AppButton
              variant="primary"
              :disabled="!selectedMemberId || assigningMember"
              @click="handleAssignMember"
            >
              {{ assigningMember ? "Assigning..." : "Assign" }}
            </AppButton>
            <AppButton variant="secondary" @click="showAssignForm = false">
              Cancel
            </AppButton>
          </div>
        </div>

        <!-- Actions -->
        <div class="flex gap-2 pt-4">
          <AppButton
            v-if="selectedSeat.isOccupied && selectedSeat.currentOccupant"
            variant="primary"
            class="flex-1"
            :disabled="checkingOut"
            @click="handleCheckout"
          >
            {{ checkingOut ? "Checking out..." : "Checkout" }}
          </AppButton>
          <AppButton
            v-if="!selectedSeat.isOccupied && selectedSeat.assignedMember"
            variant="primary"
            class="flex-1"
            :disabled="checkingIn"
            @click="handleQuickCheckIn"
          >
            {{ checkingIn ? "Checking in..." : `Check in ${selectedSeat.assignedMember.memberName.split(" ")[0]}` }}
          </AppButton>
          <AppButton
            v-if="!selectedSeat.isOccupied && !selectedSeat.assignedMember && !showAssignForm"
            variant="secondary"
            class="flex-1"
            @click="openAssignForm"
          >
            Assign Member
          </AppButton>
          <AppButton
            v-if="!showAssignForm"
            variant="secondary"
            class="flex-1"
            @click="showSeatModal = false"
          >
            Close
          </AppButton>
        </div>
      </div>
    </AppModal>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "dashboard", middleware: "org-required" });

const { orgId, currentOrg } = useOrg();
const { api } = useApi();

const seatsTitle = computed(() => {
  const type = currentOrg.value?.type;
  if (type === 'gym') return 'Gym Slots';
  if (type === 'tuition') return 'Class Seats';
  if (type === 'library') return 'Library Seats';
  return 'Seats';
});
const searchQuery = ref("");
const statusFilter = ref("all");
const timeFilter = ref("all");
const genderFilter = ref("all");
const loading = ref(false);
const loadedOnce = ref(false);
const showSeatModal = ref(false);
const selectedSeat = ref<any>(null);
const checkingOut = ref(false);
const checkingIn = ref(false);

// Assign member state
const showAssignForm = ref(false);
const memberSearchQuery = ref("");
const memberSearchResults = ref<{ id: number; name: string; phone: string | null }[]>([]);
const searchingMembers = ref(false);
const selectedMemberId = ref<number | null>(null);
const selectedMemberName = ref("");
const assigningMember = ref(false);
const assignError = ref("");
const removingAssignment = ref(false);

// Batch support
interface Batch {
  id: number;
  name: string;
  startTime: string | null;
  endTime: string | null;
  isActive: boolean;
  displayOrder: number;
}

const batches = ref<Batch[]>([]);
const selectedBatchId = ref<number | null>(null);
const activeBatches = computed(() => batches.value.filter(b => b.isActive));

interface Seat {
  id: number;
  seatNumber: string;
  seatLabel?: string | null;
  timePreference?: string | null;
  genderPreference?: string | null;
  isOccupied: boolean;
  currentOccupant?: {
    checkInId: number;
    memberId: number;
    memberName: string;
    memberGender?: string | null;
    checkedInAt: string;
  } | null;
  assignedMember?: {
    memberId: number;
    memberName: string;
    memberGender?: string | null;
  } | null;
  memberAlert?: {
    hasActiveSubscription: boolean;
    paymentStatus: string | null;
  } | null;
}

const seats = ref<Seat[]>([]);

// ---------------------------------------------------------------- colour map
type SeatState = "free" | "paid" | "due" | "expired";
const MAP_STYLE: Record<SeatState, { tile: string; swatch: string; label: string }> = {
  free: { tile: "border-emerald-300 bg-emerald-50 text-emerald-800", swatch: "border border-emerald-300 bg-emerald-50", label: "Free" },
  paid: { tile: "border-primary-700 bg-primary-600 text-white", swatch: "bg-primary-600", label: "Taken, paid" },
  due: { tile: "border-amber-500 bg-amber-400 text-amber-950", swatch: "bg-amber-400", label: "Fee due" },
  expired: { tile: "border-danger-700 bg-danger-600 text-white", swatch: "bg-danger-600", label: "Expired" },
};
const seatView = ref<"map" | "cards">("map");
onMounted(() => {
  try {
    const v = localStorage.getItem("mb-seat-view");
    if (v === "map" || v === "cards") seatView.value = v;
  }
  catch { /* storage blocked: keep the map */ }
});
function setSeatView(v: "map" | "cards") {
  seatView.value = v;
  try { localStorage.setItem("mb-seat-view", v); }
  catch { /* ignore */ }
}
function seatState(seat: Seat): SeatState {
  if (!seat.assignedMember && !seat.currentOccupant) return "free";
  const a = seat.memberAlert;
  if (a && !a.hasActiveSubscription) return "expired";
  if (a && (a.paymentStatus === "unpaid" || a.paymentStatus === "partial")) return "due";
  return "paid";
}
function seatPerson(seat: Seat) {
  const name = seat.currentOccupant?.memberName || seat.assignedMember?.memberName;
  return name ? name.split(" ")[0] : "";
}
function seatTitle(seat: Seat) {
  const who = seat.currentOccupant?.memberName || seat.assignedMember?.memberName;
  return `Seat ${seat.seatNumber}: ${who ? `${who}, ${MAP_STYLE[seatState(seat)].label.toLowerCase()}` : "free"}${seat.isOccupied ? ", checked in" : ""}`;
}
const mapCounts = computed(() => {
  const c: Record<SeatState, number> = { free: 0, paid: 0, due: 0, expired: 0 };
  for (const s of filteredSeats.value) c[seatState(s)]++;
  return c;
});
const mapLegend = computed(() => (Object.keys(MAP_STYLE) as SeatState[]).map(key => ({ key, ...MAP_STYLE[key] })));
const stats = ref({
  total: 0,
  taken: 0,
  free: 0,
  occupied: 0,
  vacant: 0,
  assigned: 0,
  unassigned: 0,
  maleOccupied: 0,
  femaleOccupied: 0,
  needsAttention: 0,
});

const showFilters = ref(false);
const activeFilterCount = computed(() => [statusFilter.value, timeFilter.value, genderFilter.value].filter(v => v !== "all").length);

// Filter seats by search query (member name)
const filteredSeats = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  if (!query) return seats.value;
  return seats.value.filter((seat) => {
    const occupantName = seat.currentOccupant?.memberName?.toLowerCase() || "";
    const assignedName = seat.assignedMember?.memberName?.toLowerCase() || "";
    const seatNumber = seat.seatNumber?.toLowerCase() || "";
    return occupantName.includes(query) || assignedName.includes(query) || seatNumber.includes(query);
  });
});

// Fetch batches on mount
async function fetchBatches() {
  try {
    const data = await api<{ batches: Batch[] }>(`/api/orgs/${orgId.value}/seat-batches`);
    batches.value = data.batches;
    // Auto-select first active batch if batches exist
    if (activeBatches.value.length > 0 && !selectedBatchId.value) {
      selectedBatchId.value = activeBatches.value[0]!.id;
    }
  } catch {
    batches.value = [];
  }
}

function selectBatch(batchId: number) {
  selectedBatchId.value = batchId;
}

// Fetch seats
async function fetchSeats() {
  loading.value = true;
  try {
    const queryParams: Record<string, any> = {
      status: statusFilter.value,
    };
    if (selectedBatchId.value) {
      queryParams.batchId = selectedBatchId.value;
    } else {
      if (timeFilter.value !== "all") queryParams.timeFilter = timeFilter.value;
      if (genderFilter.value !== "all") queryParams.genderFilter = genderFilter.value;
    }

    const data = await api<{ seats: Seat[]; stats: any }>(`/api/orgs/${orgId.value}/seats`, {
      query: queryParams,
    });
    seats.value = data.seats;
    stats.value = data.stats;
    loadedOnce.value = true;
  } catch (error: any) {
    console.error("Failed to fetch seats:", error);
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await fetchBatches();
  await fetchSeats();
});

// A business with no seats at all gets the one-step setup instead of an empty map.
const noSeatsYet = computed(() => loadedOnce.value && !selectedBatchId.value && statusFilter.value === "all"
  && timeFilter.value === "all" && genderFilter.value === "all" && (stats.value?.total ?? 0) === 0);
const memberWord = computed(() => (currentOrg.value?.type === "tuition" ? "student" : "member"));
const setupCount = ref("");
const settingUp = ref(false);
const setupError = ref("");
async function quickSetup() {
  setupError.value = "";
  const n = Number(setupCount.value);
  if (!Number.isInteger(n) || n < 1 || n > 300) {
    setupError.value = "Enter a number from 1 to 300.";
    return;
  }
  settingUp.value = true;
  try {
    await api(`/api/orgs/${orgId.value}/seats/bulk`, { method: "POST", body: { prefix: "", startNumber: 1, endNumber: n } });
    await fetchSeats();
  }
  catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } };
    setupError.value = err.data?.statusMessage || "Couldn't create the seats. Please try again.";
  }
  finally {
    settingUp.value = false;
  }
}

// Watch filters and batch selection
watch([statusFilter, timeFilter, genderFilter, selectedBatchId], () => {
  fetchSeats();
});

// Handle seat click
function handleSeatClick(seat: Seat) {
  selectedSeat.value = seat;
  showAssignForm.value = false;
  showSeatModal.value = true;
}

// Go to check-in page
function goToCheckIn() {
  if (selectedSeat.value) {
    const params = new URLSearchParams({ seatId: String(selectedSeat.value.id) });
    if (selectedBatchId.value) {
      params.set("batchId", String(selectedBatchId.value));
    }
    navigateTo(`/dashboard/check-ins?${params.toString()}`);
  } else {
    navigateTo("/dashboard/check-ins");
  }
  showSeatModal.value = false;
}

// Quick check-in for seats with assigned members
async function handleQuickCheckIn() {
  if (!selectedSeat.value?.assignedMember?.memberId) return;

  checkingIn.value = true;
  try {
    const payload: Record<string, any> = {
      memberId: selectedSeat.value.assignedMember.memberId,
      seatId: selectedSeat.value.id,
    };
    if (selectedBatchId.value) {
      payload.batchId = selectedBatchId.value;
    }

    await api(`/api/orgs/${orgId.value}/check-ins`, {
      method: "POST",
      body: payload,
    });

    showSeatModal.value = false;
    selectedSeat.value = null;
    await fetchSeats();
  } catch (error: any) {
    console.error("Failed to check in:", error);
    alert(error?.data?.statusMessage || "Failed to check in member");
  } finally {
    checkingIn.value = false;
  }
}

// Handle checkout
async function handleCheckout() {
  if (!selectedSeat.value?.currentOccupant?.checkInId) {
    return;
  }

  checkingOut.value = true;
  try {
    await api(`/api/orgs/${orgId.value}/check-ins/${selectedSeat.value.currentOccupant.checkInId}`, {
      method: "PUT",
    });

    // Close modal
    showSeatModal.value = false;
    selectedSeat.value = null;

    // Refresh seats
    await fetchSeats();
  } catch (error: any) {
    console.error("Failed to checkout:", error);
  } finally {
    checkingOut.value = false;
  }
}

// Assign member from seat modal
let memberSearchTimeout: ReturnType<typeof setTimeout> | null = null;

function debouncedMemberSearch() {
  if (memberSearchTimeout) clearTimeout(memberSearchTimeout);
  memberSearchTimeout = setTimeout(() => searchMembers(), 300);
}

async function searchMembers() {
  const q = memberSearchQuery.value.trim();
  if (q.length < 2) {
    memberSearchResults.value = [];
    return;
  }
  searchingMembers.value = true;
  try {
    const data = await api<{ members: { id: number; name: string; phone: string | null }[] }>(
      `/api/orgs/${orgId.value}/members`,
      { query: { search: q, status: "active", limit: 10 } },
    );
    memberSearchResults.value = data.members;
  } catch {
    memberSearchResults.value = [];
  } finally {
    searchingMembers.value = false;
  }
}

function selectMember(m: { id: number; name: string }) {
  selectedMemberId.value = m.id;
  selectedMemberName.value = m.name;
  memberSearchQuery.value = "";
  memberSearchResults.value = [];
}

function clearSelectedMember() {
  selectedMemberId.value = null;
  selectedMemberName.value = "";
}

function openAssignForm() {
  showAssignForm.value = true;
  assignError.value = "";
  memberSearchQuery.value = "";
  memberSearchResults.value = [];
  clearSelectedMember();
}

async function handleAssignMember() {
  if (!selectedMemberId.value || !selectedSeat.value) return;

  assigningMember.value = true;
  assignError.value = "";
  try {
    await api(`/api/orgs/${orgId.value}/members/${selectedMemberId.value}/seat-assignment`, {
      method: "POST",
      body: {
        seatId: selectedSeat.value.id,
        batchId: selectedBatchId.value || null,
      },
    });

    showAssignForm.value = false;
    showSeatModal.value = false;
    selectedSeat.value = null;
    await fetchSeats();
  } catch (error: any) {
    assignError.value = error?.data?.statusMessage || "Failed to assign member";
  } finally {
    assigningMember.value = false;
  }
}

// Remove seat assignment
async function handleRemoveAssignment() {
  if (!selectedSeat.value?.assignedMember?.memberId) return;

  removingAssignment.value = true;
  try {
    const params = new URLSearchParams();
    if (selectedBatchId.value) {
      params.set("batchId", String(selectedBatchId.value));
    }
    const queryString = params.toString();
    const url = `/api/orgs/${orgId.value}/members/${selectedSeat.value.assignedMember.memberId}/seat-assignment${queryString ? `?${queryString}` : ""}`;

    await api(url, { method: "DELETE" });

    showSeatModal.value = false;
    selectedSeat.value = null;
    await fetchSeats();
  } catch (error: any) {
    console.error("Failed to remove assignment:", error);
  } finally {
    removingAssignment.value = false;
  }
}

// Format date time
function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
</script>
