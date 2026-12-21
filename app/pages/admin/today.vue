<template>
  <div class="space-y-5">
    <!-- Greeting -->
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="text-sm text-slate-600">{{ todayLabel }}</p>
        <h1 class="mt-0.5 text-2xl font-semibold text-slate-900 sm:text-[28px]">{{ greeting }}, Pravin</h1>
        <p class="mt-1 text-sm text-slate-600">
          <template v-if="data">
            <span :class="openTodos.length ? 'text-amber-700' : 'text-green-700'" class="font-medium">
              {{ openTodos.length ? `${openTodos.length} ${openTodos.length === 1 ? "thing needs" : "things need"} you` : "Nothing needs you right now" }}
            </span>
            <template v-if="pulse?.autopilot.status"> · autopilot {{ AUTOPILOT_WORD[pulse.autopilot.status] }}</template>
          </template>
        </p>
      </div>
      <button
        type="button"
        class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100"
        aria-label="Refresh"
        @click="refreshAll"
      >
        <svg class="h-[18px] w-[18px]" :class="{ 'animate-spin': pending || pulsePending }" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
        </svg>
      </button>
    </div>

    <div v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      Could not load today's list.
    </div>

    <div v-if="pulse?.failed.length" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      Some numbers didn't load ({{ pulse.failed.join(", ") }}), so they may show as zero. Tap refresh to try again.
    </div>

    <!-- Headline numbers -->
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <NuxtLink
        v-for="k in kpis"
        :key="k.label"
        :to="k.to"
        class="admin-kpi block px-4 py-3.5 transition-colors hover:border-slate-300"
      >
        <p class="flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
          <svg class="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path :d="k.icon" /></svg>
          {{ k.label }}
        </p>
        <p class="mt-1.5 text-[26px] font-semibold leading-none tracking-tight text-slate-900">
          <span v-if="k.value === null" class="inline-block h-6 w-14 animate-pulse rounded bg-slate-100 align-middle" />
          <template v-else>{{ k.value }}</template>
        </p>
        <p class="mt-1.5 min-h-4 text-xs text-slate-600">
          <span v-if="k.delta" :class="k.delta.up ? 'admin-up' : k.delta.down ? 'admin-down' : 'text-slate-600'" class="font-medium">{{ k.delta.text }}</span>
          {{ k.subtitle }}
        </p>
      </NuxtLink>
    </div>

    <div class="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div class="space-y-5">
        <!-- Needs you -->
        <section class="rounded-xl border border-slate-200 bg-white">
          <div class="flex flex-col gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <h2 class="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
              <span class="h-2 w-2 rounded-full" :class="openTodos.length ? 'bg-amber-500' : 'bg-green-600'" aria-hidden="true" />
              Needs you
              <span v-if="openTodos.length" class="font-normal text-slate-600">{{ openTodos.length }}</span>
            </h2>
            <div v-if="kindsPresent.length > 1" class="-ml-1 flex flex-wrap gap-1">
              <button
                v-for="k in ['all', ...kindsPresent]"
                :key="k"
                type="button"
                class="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium"
                :class="filter === k ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-100'"
                @click="filter = k"
              >
                {{ k === 'all' ? 'All' : KIND_META[k as TodoKind].short }}
              </button>
            </div>
          </div>

          <div v-if="pending && !data" class="space-y-3 p-4">
            <div v-for="i in 3" :key="i" class="h-12 animate-pulse rounded-lg bg-slate-50" />
          </div>
          <ul v-else-if="filteredTodos.length" class="divide-y divide-slate-100">
            <li
              v-for="t in shownTodos"
              :key="todoKey(t)"
              class="flex flex-wrap gap-x-3 gap-y-2 px-4 py-3.5 sm:flex-nowrap sm:px-5"
            >
              <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" :class="KIND_META[t.kind].dot" aria-hidden="true" />
              <div class="min-w-0 flex-1 basis-[calc(100%-1.25rem)] sm:basis-auto">
                <div class="flex flex-wrap items-baseline gap-x-2">
                  <NuxtLink :to="t.link" class="font-semibold text-slate-900 hover:text-primary-700">{{ t.title }}</NuxtLink>
                  <span class="text-xs text-slate-600">{{ KIND_META[t.kind].label }}<template v-if="t.at"> · {{ ago(t.at, '') }}</template></span>
                </div>
                <p class="mt-0.5 line-clamp-2 break-words text-sm text-slate-600">{{ t.detail }}</p>
              </div>
              <div class="ml-5 flex shrink-0 items-start gap-1 sm:ml-0">
                <AppAction
                  v-if="t.kind === 'help_form' && t.ref?.helpRequestId"
                  icon="check"
                 
                  :loading="busyKey === todoKey(t)"
                  @click="resolveHelp(t)">
                  Done
                </AppAction>
                <AppAction
                  v-else-if="t.kind === 'setup_help' && t.orgId"
                  icon="check"
                 
                  :loading="busyKey === todoKey(t)"
                  @click="markSetupHelp(t)">
                  Contacted
                </AppAction>
                <AppAction
                  v-else-if="t.kind === 'follow_up' && t.orgId"
                  icon="check"
                 
                  :loading="busyKey === todoKey(t)"
                  @click="clearFollowUp(t)">
                  Done
                </AppAction>
                <NuxtLink
                  :to="t.link"
                  class="inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-primary-700 hover:bg-primary-50"
                >
                  Open
                  <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                </NuxtLink>
              </div>
            </li>
          </ul>
          <div v-else-if="data" class="px-5 py-9 text-center">
            <p class="font-semibold text-slate-800">All clear</p>
            <p class="mt-1 text-sm text-slate-600">No unread chats, help requests, failed uploads or follow-ups due.</p>
          </div>
          <button
            v-if="filteredTodos.length > TODO_LIMIT"
            type="button"
            class="w-full cursor-pointer border-t border-slate-100 px-4 py-3 text-sm font-medium text-primary-700 hover:bg-slate-50"
            @click="showAllTodos = !showAllTodos"
          >
            {{ showAllTodos ? "Show fewer" : `Show all ${filteredTodos.length}` }}
          </button>

          <!-- Closed automatically: we wrote, they never answered. They come back if they reply. -->
          <div v-if="data?.closed?.length" class="border-t border-slate-100">
            <button
              type="button"
              class="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-slate-50 sm:px-5"
              :aria-expanded="showClosed"
              @click="showClosed = !showClosed"
            >
              <span class="text-slate-600">
                <span class="font-medium text-slate-800">{{ data.closed.length }} closed automatically</span>
                · we already wrote and got no answer. They come back if the owner replies.
              </span>
              <span class="shrink-0 font-medium text-primary-700">{{ showClosed ? "Hide" : "Show" }}</span>
            </button>
            <ul v-if="showClosed" class="divide-y divide-slate-100 border-t border-slate-100">
              <li v-for="t in data.closed" :key="`closed-${todoKey(t)}`" class="flex gap-3 px-4 py-3 sm:px-5">
                <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-300" aria-hidden="true" />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-baseline gap-x-2">
                    <NuxtLink :to="t.link" class="font-medium text-slate-800 hover:text-primary-700">{{ t.title }}</NuxtLink>
                    <span class="text-xs text-slate-600">{{ KIND_META[t.kind].label }}</span>
                  </div>
                  <p class="mt-0.5 text-sm text-slate-600">{{ t.detail }}</p>
                </div>
              </li>
            </ul>
          </div>
        </section>

        <!-- Growth -->
        <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-[15px] font-semibold text-slate-900">Visitors in India, last 14 days</h2>
            <NuxtLink to="/admin/analytics" class="text-sm font-medium text-primary-700">Details</NuxtLink>
          </div>
          <template v-if="pulse">
            <div class="mt-4 flex h-24 items-end gap-1" role="img" :aria-label="`Daily visitors: ${pulse.growth.days.map(d => d.visitors).join(', ')}`">
              <div v-for="(d, i) in pulse.growth.days" :key="d.day" class="flex flex-1 flex-col items-center gap-1">
                <span class="text-[10px] tabular-nums text-slate-600">{{ d.visitors || "" }}</span>
                <div
                  class="w-full rounded-t-[4px]"
                  :class="i >= 7 ? 'bg-primary-500' : 'bg-slate-300'"
                  :style="{ height: `${Math.max(3, (d.visitors / maxDay) * 64)}px` }"
                />
              </div>
            </div>
            <div class="mt-1.5 flex justify-between text-[11px] text-slate-500">
              <span>{{ shortDay(pulse.growth.days[0]?.day) }}</span>
              <span>Last week <span class="inline-block h-2 w-2 rounded-sm bg-slate-300 align-middle" /> · This week <span class="inline-block h-2 w-2 rounded-sm bg-primary-500 align-middle" /></span>
              <span>Today</span>
            </div>

            <p class="mt-2 text-[12px] text-slate-600">All countries this week: {{ formatNumber(pulse.growth.visitorsAll7) }} (most visits from abroad are scripted, not people)</p>

            <p class="mt-5 text-[13px] font-medium text-slate-700">Where this week's visitors in India came from</p>
            <div v-if="pulse.growth.sources.length" class="mt-2 space-y-2">
              <div v-for="s in pulse.growth.sources" :key="s.source" class="flex items-center gap-3 text-sm">
                <span class="w-24 shrink-0 truncate text-slate-800">{{ s.source }}</span>
                <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div class="h-full rounded-full bg-primary-500" :style="{ width: `${(s.visitors / maxSource) * 100}%` }" />
                </div>
                <span class="w-8 text-right tabular-nums text-slate-700">{{ s.visitors }}</span>
              </div>
            </div>
            <p v-else class="mt-2 text-sm text-slate-600">No visitors tracked this week.</p>
          </template>
          <div v-else class="mt-4 h-40 animate-pulse rounded-lg bg-slate-50" />
        </section>

        <!-- Signups -->
        <section class="rounded-xl border border-slate-200 bg-white">
          <div class="flex items-center justify-between gap-2 px-4 pt-4 sm:px-5">
            <h2 class="text-[15px] font-semibold text-slate-900">New signups, last 28 days</h2>
            <NuxtLink to="/admin/businesses?health=new" class="text-sm font-medium text-primary-700">All</NuxtLink>
          </div>
          <template v-if="pulse">
            <div v-if="Object.keys(pulse.growth.signupSources).length" class="flex flex-wrap gap-1.5 px-4 pt-3 sm:px-5">
              <span v-for="(n, src) in pulse.growth.signupSources" :key="src" class="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                {{ src }} <span class="font-semibold text-slate-900">{{ n }}</span>
              </span>
            </div>
            <ul v-if="pulse.growth.signups.length" class="mt-2 divide-y divide-slate-100">
              <li v-for="s in pulse.growth.signups" :key="s.orgId">
                <NuxtLink :to="`/admin/businesses/${s.orgId}`" class="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5">
                  <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-semibold text-primary-700">{{ initial(s.name) }}</span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-medium text-slate-900">{{ s.name }}</p>
                    <p class="truncate text-xs text-slate-600">
                      {{ s.type }}<template v-if="s.city"> · {{ s.city }}</template> · from {{ s.source }}<template v-if="s.landing"> ({{ s.landing }})</template>
                    </p>
                  </div>
                  <div class="shrink-0 text-right">
                    <p class="text-xs text-slate-600">{{ ago(s.createdAt, '') }}</p>
                    <p class="text-xs" :class="s.members ? 'text-green-700' : 'text-amber-700'">{{ s.members ? `${s.members} members` : "No members" }}</p>
                  </div>
                </NuxtLink>
              </li>
            </ul>
            <p v-else class="px-4 py-6 text-sm text-slate-600 sm:px-5">No real signups in the last 28 days.</p>
          </template>
          <div v-else class="m-4 h-32 animate-pulse rounded-lg bg-slate-50" />
        </section>

        <!-- Last 48 hours -->
        <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 class="text-[15px] font-semibold text-slate-900">Last 48 hours</h2>
          <ul v-if="data?.feed.length" class="mt-3 space-y-3">
            <li v-for="(f, i) in data.feed" :key="i" class="flex gap-3 text-sm">
              <span class="w-16 shrink-0 text-xs leading-5 text-slate-600">{{ ago(f.at) }}</span>
              <NuxtLink v-if="f.orgId" :to="`/admin/businesses/${f.orgId}`" class="min-w-0 break-words text-slate-800 hover:text-primary-700">{{ f.text }}</NuxtLink>
              <span v-else class="min-w-0 break-words text-slate-800">{{ f.text }}</span>
            </li>
          </ul>
          <p v-else-if="data" class="mt-3 text-sm text-slate-600">Quiet. Nothing happened in the last two days.</p>
        </section>
      </div>

      <div class="space-y-5">
        <!-- Money -->
        <section class="admin-glow rounded-xl border border-slate-200 p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-[15px] font-semibold text-slate-900">Revenue</h2>
            <NuxtLink to="/admin/services" class="text-sm font-medium text-primary-700">Plans & bills</NuxtLink>
          </div>
          <template v-if="pulse">
            <div class="mt-3 flex items-end gap-2">
              <p class="text-3xl font-semibold tracking-tight text-slate-900">{{ formatRupees(pulse.money.mrr) }}</p>
              <p class="pb-1 text-sm text-slate-600">a month</p>
            </div>
            <p class="mt-1 text-sm text-slate-600">
              {{ pulse.money.paying }} paying · {{ pulse.money.trials.length }} on trial<template v-if="pulse.money.paidThisMonth"> · {{ formatRupees(pulse.money.paidThisMonth) }} paid this month</template>
            </p>

            <div v-if="pulse.money.billsToCheck.length" class="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p class="text-sm font-semibold text-amber-800">{{ pulse.money.billsToCheck.length }} {{ pulse.money.billsToCheck.length === 1 ? "bill says" : "bills say" }} paid, check UPI</p>
              <ul class="mt-1 space-y-0.5 text-sm text-amber-900">
                <li v-for="b in pulse.money.billsToCheck" :key="b.id">{{ b.name }}: {{ formatRupees(b.amount) }} ({{ b.period }})</li>
              </ul>
            </div>

            <p class="mt-4 text-[13px] font-medium text-slate-700">Trials</p>
            <ul v-if="pulse.money.trials.length" class="mt-2 space-y-2">
              <li v-for="t in pulse.money.trials" :key="`${t.orgId}-${t.plan}`">
                <NuxtLink :to="`/admin/businesses/${t.orgId}`" class="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 hover:bg-slate-50">
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-slate-900">{{ t.name }}</p>
                    <p class="text-xs text-slate-600">{{ t.plan }} · ends {{ formatDate(t.trialEndsOn) }}</p>
                  </div>
                  <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold" :class="daysLeft(t.trialEndsOn) <= 3 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'">
                    {{ daysLeftLabel(t.trialEndsOn) }}
                  </span>
                </NuxtLink>
              </li>
            </ul>
            <p v-else class="mt-1 text-sm text-slate-600">No one is on a trial right now.</p>
            <p v-if="pulse.money.billsDue" class="mt-3 text-xs text-slate-600">
              {{ pulse.money.billsDue }} {{ pulse.money.billsDue === 1 ? "bill" : "bills" }} waiting to be paid ({{ formatRupees(pulse.money.billsDueAmount) }})
            </p>
          </template>
          <div v-else class="mt-3 h-32 animate-pulse rounded-lg bg-slate-50" />
        </section>

        <!-- Autopilot -->
        <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
              <span class="relative flex h-2.5 w-2.5">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-50" :class="statusDot" />
                <span class="relative inline-flex h-2.5 w-2.5 rounded-full" :class="statusDot" />
              </span>
              Autopilot
            </h2>
            <span v-if="pulse?.autopilot.status" class="text-sm font-medium" :class="statusText">{{ AUTOPILOT_LABEL[pulse.autopilot.status] }}</span>
          </div>
          <template v-if="pulse">
            <ul v-if="pulse.autopilot.issues.length" class="mt-3 space-y-2">
              <li v-for="i in pulse.autopilot.issues" :key="i.id" class="flex gap-2.5 text-sm">
                <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" :class="i.severity === 'high' ? 'bg-red-600' : i.severity === 'medium' ? 'bg-amber-500' : 'bg-slate-400'" aria-hidden="true" />
                <span class="text-slate-800">{{ i.title }} <span class="text-slate-600">({{ i.count }})</span></span>
              </li>
            </ul>
            <p v-else-if="pulse.autopilot.status" class="mt-3 text-sm text-slate-600">No stuck owners or errors found.</p>

            <div v-if="pulse.autopilot.number" class="mt-4 flex items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-sm">
              <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="QUALITY[pulse.autopilot.number.quality ?? '']?.dot ?? 'bg-slate-400'" aria-hidden="true" />
              <span class="flex-1 text-slate-800">WhatsApp number quality: <span class="font-semibold" :class="QUALITY[pulse.autopilot.number.quality ?? '']?.text ?? 'text-slate-700'">{{ QUALITY[pulse.autopilot.number.quality ?? '']?.label ?? (pulse.autopilot.number.quality || "Unknown") }}</span></span>
              <span v-if="pulse.autopilot.number.tier" class="shrink-0 text-xs text-slate-600">{{ tierLabel(pulse.autopilot.number.tier) }}</span>
            </div>
            <div class="mt-3 grid grid-cols-2 gap-3">
              <div class="rounded-lg bg-slate-50 p-3">
                <p class="text-xs text-slate-600">WhatsApp reminders, 7 days</p>
                <p class="mt-1 text-xl font-semibold text-slate-900">{{ formatNumber(pulse.autopilot.reminders.sent7) }}</p>
                <p class="mt-0.5 text-xs text-slate-600">
                  {{ pulse.autopilot.reminders.delivered7 }} delivered<template v-if="pulse.autopilot.reminders.failed7"> · <span class="text-red-700">{{ pulse.autopilot.reminders.failed7 }} failed</span></template>
                </p>
              </div>
              <NuxtLink to="/admin/outreach" class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100">
                <p class="text-xs text-slate-600">Cold email today</p>
                <template v-if="pulse.autopilot.outreach">
                  <p class="mt-1 text-xl font-semibold text-slate-900">{{ pulse.autopilot.outreach.sentToday }}<span class="text-sm font-normal text-slate-600"> / {{ pulse.autopilot.outreach.dailyCap }}</span></p>
                  <p class="mt-0.5 text-xs text-slate-600">
                    <template v-if="!pulse.autopilot.outreach.enabled"><span class="text-amber-700">Switched off</span> · </template>{{ pulse.autopilot.outreach.counts.replied ?? 0 }} replied · {{ pulse.autopilot.outreach.counts.new ?? 0 }} queued
                  </p>
                </template>
                <p v-else class="mt-1 text-sm text-slate-600">Not available</p>
              </NuxtLink>
            </div>
          </template>
          <div v-else class="mt-3 h-28 animate-pulse rounded-lg bg-slate-50" />
        </section>

        <!-- Videos -->
        <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-[15px] font-semibold text-slate-900">Instagram videos</h2>
            <a href="https://www.instagram.com/memberbook.in/" target="_blank" rel="noopener" class="text-sm font-medium text-primary-700">Open</a>
          </div>
          <div v-if="igPending" class="mt-3 space-y-2">
            <div v-for="i in 3" :key="i" class="h-10 animate-pulse rounded-lg bg-slate-50" />
          </div>
          <template v-else-if="ig?.media?.length">
            <p class="mt-1 text-sm text-slate-600">
              {{ formatNumber(igTotals.views) }} views · {{ formatNumber(igTotals.likes) }} likes on the last {{ ig.media.length }} posts
            </p>
            <ul class="mt-3 divide-y divide-slate-100">
              <li v-for="m in ig.media" :key="m.id">
                <a :href="m.permalink" target="_blank" rel="noopener" class="flex items-center gap-3 py-2.5">
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm text-slate-800">{{ m.caption || "Untitled post" }}</p>
                    <p class="text-xs text-slate-600">{{ ago(m.timestamp, '') }}</p>
                  </div>
                  <div class="flex shrink-0 items-center gap-3 text-xs tabular-nums text-slate-700">
                    <span class="flex items-center gap-1" title="Views">
                      <svg class="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
                      {{ m.views ?? "–" }}
                    </span>
                    <span class="flex items-center gap-1" title="Likes">
                      <svg class="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
                      {{ m.likes ?? "–" }}
                    </span>
                  </div>
                </a>
              </li>
            </ul>
          </template>
          <p v-else class="mt-2 text-sm text-slate-600">Instagram stats aren't available right now (token missing or Instagram didn't answer).</p>
        </section>

        <!-- Businesses by health -->
        <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 class="text-[15px] font-semibold text-slate-900">Businesses by health</h2>
          <ul v-if="data" class="mt-3 space-y-2">
            <li v-for="h in HEALTH_ORDER" :key="h">
              <NuxtLink :to="`/admin/businesses?health=${h}`" class="flex items-center gap-2.5 rounded-md py-1 text-sm hover:text-primary-700">
                <span class="h-2 w-2 rounded-full" :class="HEALTH_META[h].dot" aria-hidden="true" />
                <span class="text-slate-800">{{ HEALTH_META[h].label }}</span>
                <span class="flex-1 border-b border-dotted border-slate-200" />
                <span class="font-semibold tabular-nums text-slate-900">{{ data.counts[h] ?? 0 }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Morning email -->
        <section class="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 class="text-[15px] font-semibold text-slate-900">Morning email</h2>
          <p class="mt-1 text-sm text-slate-600">
            This list and yesterday's numbers are emailed to you every day at 9 AM.
          </p>
          <div class="mt-2 flex flex-wrap gap-1">
            <AppAction icon="eye" :loading="previewLoading" @click="togglePreview">
                  {{ preview ? "Hide preview" : "Preview" }}
                </AppAction>
            <AppAction icon="send" :loading="sending" @click="sendDigest">
                  Send it now
                </AppAction>
          </div>
          <p v-if="digestNote" class="mt-2 text-sm" :class="digestOk ? 'text-green-700' : 'text-red-700'">{{ digestNote }}</p>
          <div v-if="preview" class="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p class="text-xs font-semibold text-slate-700">{{ preview.subject }}</p>
            <pre class="mt-2 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-xs leading-5 text-slate-700">{{ preview.text }}</pre>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: "admin", middleware: "admin" });

type TodoKind = "whatsapp" | "setup_help" | "help_form" | "upload_failed" | "upload_stuck" | "follow_up" | "claims" | "slipping" | "new_signup" | "addon_review" | "addon_stuck" | "addon_bill";

interface TodoItem {
  kind: TodoKind;
  priority: number;
  title: string;
  detail: string;
  at: string | null;
  orgId: number | null;
  link: string;
  ref?: { helpRequestId?: number; phone?: string };
}

interface TodayData {
  today: string;
  summary: {
    activeBusinesses: number;
    usedThisWeek: number;
    slipping: number;
    churned: number;
    settingUp: number;
    newSignups7: number;
    payments7: number;
    collected7: number;
    reminders7: number;
    realBusinesses: number;
  };
  counts: Record<string, number>;
  todos: TodoItem[];
  closed?: TodoItem[];
  feed: Array<{ at: string; kind: string; text: string; orgId: number | null }>;
}

const KIND_META: Record<TodoKind, { label: string; short: string; dot: string }> = {
  whatsapp: { label: "WhatsApp", short: "WhatsApp", dot: "bg-red-600" },
  setup_help: { label: "Setup help", short: "Setup help", dot: "bg-red-600" },
  help_form: { label: "Help form", short: "Help form", dot: "bg-red-600" },
  upload_failed: { label: "Upload failed", short: "Uploads", dot: "bg-red-600" },
  upload_stuck: { label: "Upload waiting", short: "Uploads", dot: "bg-amber-500" },
  follow_up: { label: "Follow-up", short: "Follow-ups", dot: "bg-primary-600" },
  claims: { label: "Payment claims", short: "Claims", dot: "bg-amber-500" },
  slipping: { label: "Going quiet", short: "Quiet", dot: "bg-amber-500" },
  new_signup: { label: "New signup", short: "Signups", dot: "bg-sky-500" },
  addon_review: { label: "Website to check", short: "Add-ons", dot: "bg-red-600" },
  addon_stuck: { label: "Add-on waiting", short: "Add-ons", dot: "bg-amber-500" },
  addon_bill: { label: "Bill paid?", short: "Bills", dot: "bg-amber-500" },
};

const { formatNumber, formatRupees, ago } = useAdmin();

const requestFetch = useRequestFetch();
const { data, pending, error, refresh } = await useAsyncData<TodayData>(
  "admin-today",
  () => requestFetch<TodayData>("/api/admin/today"),
);

const todayLabel = computed(() =>
  new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }),
);

interface PulseData {
  today: string;
  failed: string[];
  growth: {
    visitors7: number;
    visitorsPrev7: number;
    visitorsAll7: number;
    days: Array<{ day: string; visitors: number }>;
    sources: Array<{ source: string; visitors: number }>;
    signups7: number;
    signupsPrev7: number;
    signups28: number;
    signupSources: Record<string, number>;
    signups: Array<{ orgId: number; name: string; type: string; createdAt: string; source: string; campaign: string | null; landing: string | null; city: string | null; members: number }>;
    google: { clicks: number; impressions: number; prevClicks: number; through: string } | null;
    googleConfigured: boolean;
  };
  money: {
    mrr: number;
    paying: number;
    trials: Array<{ orgId: number; name: string; plan: string; trialEndsOn: string | null }>;
    lapsed: number;
    billsToCheck: Array<{ id: number; orgId: number; name: string; amount: number; period: string }>;
    billsDue: number;
    billsDueAmount: number;
    paidThisMonth: number;
  };
  autopilot: {
    status: "red" | "amber" | "green" | null;
    issues: Array<{ id: string; severity: "high" | "medium" | "low"; title: string; count: number }>;
    reminders: { sent7: number; delivered7: number; failed7: number; tapped7: number };
    outreach: { enabled: boolean; dailyCap: number; sentToday: number; counts: Record<string, number> } | null;
    number: { quality: string | null; tier: string | null; status: string | null } | null;
  };
}

interface IgPost { id: string; permalink?: string; timestamp?: string; caption: string; likes: number | null; comments: number | null; views: number | null }

// Growth, money and autopilot load after the to-do list, so the list shows first.
const { data: pulse, pending: pulsePending, refresh: refreshPulse } = useFetch<PulseData>("/api/admin/pulse", {
  key: "admin-pulse",
  server: false,
  lazy: true,
});
const { data: ig, pending: igPending, refresh: refreshIg } = useFetch<{ media: IgPost[] }>("/api/admin/social/instagram/media", {
  key: "admin-ig",
  query: { limit: 5 },
  server: false,
  lazy: true,
});
function refreshAll() {
  refresh();
  refreshPulse();
  refreshIg();
}

const { formatDate } = useAdmin();
const QUALITY: Record<string, { label: string; dot: string; text: string }> = {
  GREEN: { label: "High", dot: "bg-green-600", text: "text-green-700" },
  YELLOW: { label: "Medium", dot: "bg-amber-500", text: "text-amber-700" },
  RED: { label: "Low", dot: "bg-red-600", text: "text-red-700" },
};
function tierLabel(tier: string) {
  const m = /^TIER_(\d+)(K?)$/.exec(tier);
  if (m) return `${m[1]}${m[2]} chats/day`;
  return tier === "TIER_UNLIMITED" ? "Unlimited" : tier.replace(/_/g, " ").toLowerCase();
}
const AUTOPILOT_WORD = { green: "healthy", amber: "has warnings", red: "needs a fix" } as const;
const AUTOPILOT_LABEL = { green: "Healthy", amber: "Warnings", red: "Needs a fix" } as const;
const statusDot = computed(() => ({ green: "bg-green-600", amber: "bg-amber-500", red: "bg-red-600" }[pulse.value?.autopilot.status ?? "green"] ?? "bg-slate-400"));
const statusText = computed(() => ({ green: "text-green-700", amber: "text-amber-700", red: "text-red-700" }[pulse.value?.autopilot.status ?? "green"]));

const greeting = computed(() => {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
});

function delta(now: number, before: number) {
  if (!now && !before) return null;
  if (!before) return { text: `+${now}`, up: true, down: false };
  const pct = Math.round(((now - before) / before) * 100);
  return { text: `${pct > 0 ? "+" : ""}${pct}%`, up: pct > 0, down: pct < 0 };
}

const kpis = computed(() => {
  const g = pulse.value?.growth;
  const m = pulse.value?.money;
  const s = data.value?.summary;
  const google = g?.google;
  return [
    {
      label: "Visitors in India",
      icon: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
      value: g ? formatNumber(g.visitors7) : null,
      delta: g ? delta(g.visitors7, g.visitorsPrev7) : null,
      subtitle: "vs last week",
      to: "/admin/analytics",
    },
    {
      label: "Signups",
      icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6",
      value: g ? formatNumber(g.signups7) : null,
      delta: g ? delta(g.signups7, g.signupsPrev7) : null,
      subtitle: g ? `7 days · ${g.signups28} in 28` : "",
      to: "/admin/businesses?health=new",
    },
    google
      ? {
          label: "Google clicks",
          icon: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z",
          value: formatNumber(google.clicks),
          delta: delta(google.clicks, google.prevClicks),
          subtitle: `${formatNumber(google.impressions)} shown`,
          to: "/admin/analytics",
        }
      : {
          label: "Active businesses",
          icon: "M3 21h18M5 21V7l7-4 7 4v14",
          value: s ? formatNumber(s.activeBusinesses) : null,
          delta: null,
          subtitle: s ? `${s.slipping} slipping, ${s.churned} churned` : "",
          to: "/admin/businesses?health=active",
        },
    {
      label: "Revenue",
      icon: "M6 4h12M6 9h12M14 20L6 13h3a4 4 0 000-8",
      value: m ? formatRupees(m.mrr) : null,
      delta: null,
      subtitle: m ? `${m.paying} paying · ${m.trials.length} on trial` : "",
      to: "/admin/services",
    },
  ];
});

const maxDay = computed(() => Math.max(1, ...(pulse.value?.growth.days ?? []).map(d => d.visitors)));
const maxSource = computed(() => Math.max(1, ...(pulse.value?.growth.sources ?? []).map(s => s.visitors)));
const igTotals = computed(() => (ig.value?.media ?? []).reduce((t, m) => ({ views: t.views + (m.views ?? 0), likes: t.likes + (m.likes ?? 0) }), { views: 0, likes: 0 }));

function shortDay(day?: string) {
  if (!day) return "";
  return new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
function initial(name: string) {
  return (name.trim()[0] || "?").toUpperCase();
}
function daysLeft(day: string | null) {
  if (!day) return 99;
  const today = pulse.value?.today ?? new Date().toISOString().slice(0, 10);
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}
function daysLeftLabel(day: string | null) {
  const d = daysLeft(day);
  return d <= 0 ? "Ends today" : d === 1 ? "1 day left" : `${d} days left`;
}

const TODO_LIMIT = 6;
const showAllTodos = ref(false);
const showClosed = ref(false);
// Items handled on this page disappear straight away; a refresh confirms.
const done = ref(new Set<string>());
function todoKey(t: TodoItem) {
  return `${t.kind}:${t.orgId ?? ""}:${t.ref?.helpRequestId ?? ""}:${t.ref?.phone ?? ""}`;
}
const openTodos = computed(() => (data.value?.todos ?? []).filter(t => !done.value.has(todoKey(t))));
const kindsPresent = computed(() => {
  const seen: TodoKind[] = [];
  for (const t of openTodos.value) {
    const short = KIND_META[t.kind].short;
    if (!seen.some(k => KIND_META[k].short === short)) seen.push(t.kind);
  }
  return seen;
});
const filter = ref<string>("all");
const filteredTodos = computed(() => {
  if (filter.value === "all") return openTodos.value;
  const short = KIND_META[filter.value as TodoKind]?.short;
  return openTodos.value.filter(t => KIND_META[t.kind].short === short);
});
const shownTodos = computed(() => (showAllTodos.value ? filteredTodos.value : filteredTodos.value.slice(0, TODO_LIMIT)));
watch(kindsPresent, (kinds) => {
  if (filter.value !== "all" && !kinds.includes(filter.value as TodoKind)) filter.value = "all";
});

useHead({ title: computed(() => openTodos.value.length ? `(${openTodos.value.length}) Home · Admin` : "Home · Admin") });

const busyKey = ref<string | null>(null);
async function act(t: TodoItem, fn: () => Promise<unknown>) {
  busyKey.value = todoKey(t);
  try {
    await fn();
    done.value = new Set([...done.value, todoKey(t)]);
  }
  finally {
    busyKey.value = null;
  }
}
// Plain string URLs keep Nuxt's typed-route inference from blowing the type checker's stack.
function call(url: string, method: "POST" | "PATCH", body: Record<string, unknown>) {
  return $fetch<unknown>(url, { method, body });
}
const resolveHelp = (t: TodoItem) => act(t, () => call(`/api/admin/help-requests/${t.ref!.helpRequestId}`, "POST", { status: "resolved" }));
const markSetupHelp = (t: TodoItem) => act(t, () => call(`/api/admin/setup-help/${t.orgId}`, "POST", { handled: true }));
const clearFollowUp = (t: TodoItem) => act(t, () => call(`/api/admin/businesses/${t.orgId}/crm`, "PATCH", { followUpOn: null }));

// Digest email preview and manual send.
const preview = ref<{ subject: string; text: string } | null>(null);
const previewLoading = ref(false);
const sending = ref(false);
const digestNote = ref("");
const digestOk = ref(false);
async function togglePreview() {
  if (preview.value) {
    preview.value = null;
    return;
  }
  previewLoading.value = true;
  try {
    preview.value = await $fetch<{ subject: string; text: string }>("/api/admin/digest" as string);
  }
  finally {
    previewLoading.value = false;
  }
}
async function sendDigest() {
  sending.value = true;
  digestNote.value = "";
  try {
    await $fetch("/api/admin/digest/send", { method: "POST" });
    digestOk.value = true;
    digestNote.value = "Sent. Check your inbox.";
  }
  catch (err) {
    digestOk.value = false;
    digestNote.value = errorMessage(err, "Could not send the email.");
  }
  finally {
    sending.value = false;
  }
}
</script>
