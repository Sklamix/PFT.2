package com.pft.terminal.ui.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.money
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.data.dto.DemoChallengeOption
import com.pft.terminal.data.dto.DemoPlansResponse
import com.pft.terminal.data.dto.TraderAccount
import com.pft.terminal.ui.SoundCue
import com.pft.terminal.ui.SoundEffects
import com.pft.terminal.ui.chart.OutlineButton
import com.pft.terminal.ui.chart.TradeButton
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.clickableNoRipple
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes

/**
 * The Account tab while signed in: who is signed in, which trading account is
 * live, the trader's other accounts (tap to switch) and the free demo challenge
 * builder. Every option shown here comes from the server — the screen never
 * decides sizes, rules or the demo cap on its own.
 */
@Composable
fun AccountScreen(
    traderName: String?,
    currentAccountId: String?,
    account: AccountView?,
    state: AccountUiState,
    onRefresh: () -> Unit,
    onSelectSize: (Int) -> Unit,
    onSelectType: (String) -> Unit,
    onSelectMode: (String) -> Unit,
    onCreateDemo: () -> Unit,
    onSwitchAccount: (String) -> Unit,
    onSignOut: () -> Unit,
) {
    LaunchedEffect(Unit) { onRefresh() }

    val name = traderName?.takeIf { it.isNotBlank() } ?: "Trader"
    val status = account?.status?.takeIf { it.isNotBlank() }
    val isDemo = account?.isDemo == true

    Box(
        Modifier
            .fillMaxSize()
            .background(PftGradients.Backdrop),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 120.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier
                        .size(46.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(PftColors.SurfaceHigh)
                        .border(1.dp, PftColors.Border, RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        initials(name),
                        style = NumericStyle.copy(fontSize = 14.sp, fontWeight = FontWeight.Bold),
                        color = PftColors.Foreground,
                    )
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Eyebrow("ACCOUNT", PftColors.Dim)
                    Spacer(Modifier.height(2.dp))
                    Text(
                        name,
                        style = MaterialTheme.typography.titleMedium,
                        color = PftColors.Foreground,
                    )
                }
                if (isDemo) {
                    DemoTag()
                    Spacer(Modifier.width(6.dp))
                }
                if (status != null) {
                    Chip(status, statusColor(status))
                }
            }

            Spacer(Modifier.height(16.dp))

            Column(
                Modifier
                    .fillMaxWidth()
                    .panel(shape = PftShapes.Card, fill = PftColors.Surface, border = PftColors.BorderStrong)
                    .padding(18.dp),
            ) {
                Eyebrow("TRADING ACCOUNT", PftColors.Muted)
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        account?.displayId?.takeIf { it.isNotBlank() } ?: "—",
                        style = NumericStyle.copy(fontSize = 22.sp, fontWeight = FontWeight.Bold),
                        color = PftColors.Foreground,
                        modifier = Modifier.weight(1f),
                    )
                    if (isDemo) DemoTag()
                }

                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    AccountStat(
                        label = "EQUITY",
                        value = account?.let { "$" + money(it.equity) } ?: "—",
                        modifier = Modifier.weight(1f),
                    )
                    AccountStat(
                        label = "BALANCE",
                        value = account?.let { "$" + money(it.balance) } ?: "—",
                        modifier = Modifier.weight(1f),
                    )
                }

                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    AccountStat(
                        label = "FREE MARGIN",
                        value = account?.let { "$" + money(it.freeMargin) } ?: "—",
                        modifier = Modifier.weight(1f),
                    )
                    AccountStat(
                        label = "LEVERAGE",
                        value = account?.leverage?.takeIf { it > 0 }?.let { "1:$it" } ?: "—",
                        modifier = Modifier.weight(1f),
                    )
                }

                if (isDemo) {
                    Spacer(Modifier.height(14.dp))
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .height(1.dp)
                            .background(PftColors.Border),
                    )
                    Spacer(Modifier.height(12.dp))
                    Text(
                        "Demo challenge · simulated funds. Not withdrawable — pass the challenge and the account is funded automatically.",
                        style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                        color = PftColors.Amber,
                    )
                }
            }

            Spacer(Modifier.height(16.dp))

            AccountsSection(
                accounts = state.accounts,
                currentAccountId = currentAccountId,
                loading = state.loading,
                error = state.error,
                switchingId = state.switchingId,
                busy = state.creating,
                onSwitchAccount = onSwitchAccount,
            )

            Spacer(Modifier.height(16.dp))

            CreateDemoSection(
                state = state,
                onRefresh = onRefresh,
                onSelectSize = onSelectSize,
                onSelectType = onSelectType,
                onSelectMode = onSelectMode,
                onCreateDemo = onCreateDemo,
            )

            Spacer(Modifier.height(16.dp))

            SoundCuesCard()

            Spacer(Modifier.height(12.dp))

            Column(
                Modifier
                    .fillMaxWidth()
                    .panel(shape = PftShapes.Tile, fill = PftColors.Surface, border = PftColors.Border)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Eyebrow("SESSION", PftColors.Dim)
                Spacer(Modifier.height(5.dp))
                Text(
                    "You are signed in on this device. Live quotes, orders and protection stay available until you sign out.",
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
                    color = PftColors.Muted,
                )
            }

            Spacer(Modifier.height(18.dp))

            OutlineButton(
                text = "Sign out",
                onClick = onSignOut,
                color = PftColors.Down,
                border = PftColors.Down.copy(alpha = 0.5f),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun SoundCuesCard() {
    val context = LocalContext.current
    var enabled by remember { mutableStateOf(SoundEffects.isEnabled(context)) }
    Column(
        Modifier
            .fillMaxWidth()
            .panel(shape = PftShapes.Tile, fill = PftColors.Surface, border = PftColors.Border)
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Eyebrow("PREFERENCES", PftColors.Dim)
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(
                    "Sound cues",
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 13.sp, fontWeight = FontWeight.Medium),
                    color = PftColors.Foreground,
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    "Soft chimes when an order opens, closes or is rejected.",
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                    color = PftColors.Muted,
                )
            }
            Spacer(Modifier.width(10.dp))
            Switch(
                checked = enabled,
                onCheckedChange = { next ->
                    enabled = next
                    SoundEffects.setEnabled(context, next)
                    // Confirm the switch with the calmest cue, not with silence.
                    if (next) SoundEffects.play(context, SoundCue.ProtectionChanged)
                },
                colors = SwitchDefaults.colors(
                    checkedThumbColor = PftColors.OnPrimary,
                    checkedTrackColor = PftColors.Primary,
                    checkedBorderColor = PftColors.Primary,
                    uncheckedThumbColor = PftColors.Muted,
                    uncheckedTrackColor = PftColors.SurfaceHigh,
                    uncheckedBorderColor = PftColors.BorderStrong,
                ),
            )
        }
    }
}

@Composable
private fun AccountsSection(
    accounts: List<TraderAccount>,
    currentAccountId: String?,
    loading: Boolean,
    error: String?,
    switchingId: String?,
    busy: Boolean,
    onSwitchAccount: (String) -> Unit,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .panel(shape = PftShapes.Card, fill = PftColors.Surface, border = PftColors.Border)
            .padding(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Eyebrow("YOUR ACCOUNTS", PftColors.Muted, Modifier.weight(1f))
            if (loading) {
                CircularProgressIndicator(
                    color = PftColors.Primary,
                    modifier = Modifier.size(14.dp),
                    strokeWidth = 2.dp,
                )
            }
        }
        Spacer(Modifier.height(10.dp))

        if (error != null) {
            Text(
                error,
                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
                color = PftColors.Down,
            )
            Spacer(Modifier.height(8.dp))
        }

        if (accounts.isEmpty()) {
            Text(
                if (loading) "Loading your accounts…" else "No accounts yet. Create a demo challenge below to start trading.",
                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
                color = PftColors.Muted,
            )
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                accounts.forEach { item ->
                    AccountRow(
                        item = item,
                        current = item.id == currentAccountId,
                        busy = switchingId == item.id,
                        enabled = switchingId == null && !busy,
                        onClick = { onSwitchAccount(item.id) },
                    )
                }
            }
        }
    }
}

@Composable
private fun AccountRow(
    item: TraderAccount,
    current: Boolean,
    busy: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(PftShapes.Tile)
            .background(if (current) PftColors.SurfaceHigh else Color.Transparent)
            .border(
                1.dp,
                if (current) PftColors.BorderStrong else PftColors.Border,
                PftShapes.Tile,
            )
            .clickableNoRipple(enabled = enabled && !current, onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    item.displayId.ifBlank { "Account" },
                    style = NumericStyle.copy(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
                    color = PftColors.Foreground,
                )
                if (item.isDemo) {
                    Spacer(Modifier.width(6.dp))
                    DemoTag()
                }
            }
            Spacer(Modifier.height(3.dp))
            Text(
                (if (item.isDemo) "Demo challenge" else "Challenge") +
                    " · $" + money(item.planSize.toDouble(), 0),
                style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
                color = PftColors.Muted,
            )
        }
        Spacer(Modifier.width(8.dp))
        when {
            busy -> CircularProgressIndicator(
                color = PftColors.Primary,
                modifier = Modifier.size(16.dp),
                strokeWidth = 2.dp,
            )
            current -> Chip("ACTIVE", PftColors.Primary, selected = true)
            item.status.isNotBlank() -> Chip(item.status.replace('_', ' '), statusColor(item.status))
        }
    }
}

@Composable
private fun CreateDemoSection(
    state: AccountUiState,
    onRefresh: () -> Unit,
    onSelectSize: (Int) -> Unit,
    onSelectType: (String) -> Unit,
    onSelectMode: (String) -> Unit,
    onCreateDemo: () -> Unit,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .panel(shape = PftShapes.Card, fill = PftColors.Surface, border = PftColors.BorderStrong)
            .padding(18.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Eyebrow("CREATE DEMO ACCOUNT", PftColors.Muted, Modifier.weight(1f))
            Chip("FREE", PftColors.Up, selected = true)
        }
        Spacer(Modifier.height(8.dp))
        Text(
            "A full Challenge on simulated funds. Choose the size and rules, trade it like any account and pass it to reach Funded. Demo profits are never withdrawable.",
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
            color = PftColors.Muted,
        )
        Spacer(Modifier.height(14.dp))

        val plans = state.plans
        when {
            plans == null && state.plansLoading -> {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CircularProgressIndicator(
                        color = PftColors.Primary,
                        modifier = Modifier.size(14.dp),
                        strokeWidth = 2.dp,
                    )
                    Spacer(Modifier.width(10.dp))
                    Text(
                        "Loading demo options…",
                        style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
                        color = PftColors.Muted,
                    )
                }
            }
            plans == null && state.plansError != null -> {
                Text(
                    state.plansError,
                    style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
                    color = PftColors.Down,
                )
                Spacer(Modifier.height(10.dp))
                OutlineButton(
                    text = "Retry",
                    onClick = onRefresh,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            plans != null -> DemoBuilder(
                plans = plans,
                state = state,
                onSelectSize = onSelectSize,
                onSelectType = onSelectType,
                onSelectMode = onSelectMode,
                onCreateDemo = onCreateDemo,
            )
        }
    }
}

@Composable
private fun DemoBuilder(
    plans: DemoPlansResponse,
    state: AccountUiState,
    onSelectSize: (Int) -> Unit,
    onSelectType: (String) -> Unit,
    onSelectMode: (String) -> Unit,
    onCreateDemo: () -> Unit,
) {
    Eyebrow("ACCOUNT SIZE", PftColors.Dim)
    Spacer(Modifier.height(8.dp))
    LazyRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        contentPadding = PaddingValues(vertical = 2.dp),
    ) {
        items(plans.sizes, key = { it.size }) { option ->
            Chip(
                text = option.label.ifBlank { "$" + money(option.size.toDouble(), 0) },
                color = PftColors.Primary,
                selected = state.selectedSize == option.size,
                modifier = Modifier.clickableNoRipple { onSelectSize(option.size) },
            )
        }
    }

    Spacer(Modifier.height(14.dp))
    Eyebrow("CHALLENGE", PftColors.Dim)
    Spacer(Modifier.height(8.dp))
    plans.challengeTypes.forEach { option ->
        ChallengeCard(
            option = option,
            selected = state.selectedType == option.id,
            onClick = { onSelectType(option.id) },
        )
        Spacer(Modifier.height(8.dp))
    }

    Eyebrow("DRAWDOWN MODE", PftColors.Dim)
    Spacer(Modifier.height(8.dp))
    LazyRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        contentPadding = PaddingValues(vertical = 2.dp),
    ) {
        items(plans.drawdownModes, key = { it.id }) { option ->
            Chip(
                text = option.label.ifBlank { option.id },
                color = PftColors.Primary,
                selected = state.selectedMode == option.id,
                modifier = Modifier.clickableNoRipple { onSelectMode(option.id) },
            )
        }
    }

    Spacer(Modifier.height(14.dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        Eyebrow("ACTIVE DEMO ACCOUNTS", PftColors.Dim, Modifier.weight(1f))
        Text(
            "${plans.active} / ${plans.limit}",
            style = NumericStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.SemiBold),
            color = if (state.demoLimitReached) PftColors.Amber else PftColors.Muted,
        )
    }
    if (state.demoLimitReached) {
        Spacer(Modifier.height(6.dp))
        Text(
            "You already hold ${plans.limit} active demo accounts. Pass or breach one before creating another.",
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
            color = PftColors.Amber,
        )
    }

    state.createError?.let { message ->
        Spacer(Modifier.height(10.dp))
        Text(
            message,
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
            color = PftColors.Down,
        )
    }
    state.notice?.let { message ->
        Spacer(Modifier.height(10.dp))
        Text(
            message,
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 12.sp),
            color = PftColors.Up,
        )
    }

    Spacer(Modifier.height(14.dp))
    TradeButton(
        text = if (state.creating) "Creating demo account…" else "Create demo account",
        color = PftColors.Primary,
        onClick = onCreateDemo,
        enabled = state.canCreateDemo,
        busy = state.creating,
        modifier = Modifier.fillMaxWidth(),
    )
}

@Composable
private fun ChallengeCard(
    option: DemoChallengeOption,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(PftShapes.Tile)
            .background(if (selected) PftColors.SurfaceHigh else Color.Transparent)
            .border(
                1.dp,
                if (selected) PftColors.Primary.copy(alpha = 0.6f) else PftColors.Border,
                PftShapes.Tile,
            )
            .clickableNoRipple(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 10.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                option.label.ifBlank { option.id },
                style = NumericStyle.copy(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
                modifier = Modifier.weight(1f),
            )
            if (selected) {
                Text(
                    "SELECTED",
                    style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
                    color = PftColors.Primary,
                )
            }
        }
        Spacer(Modifier.height(4.dp))
        Text(
            ruleLine(option),
            style = MaterialTheme.typography.bodyMedium.copy(fontSize = 11.sp),
            color = PftColors.Muted,
        )
    }
}

private fun ruleLine(option: DemoChallengeOption): String {
    fun pct(value: Double): String =
        if (value == value.toInt().toDouble()) "${value.toInt()}%" else "$value%"
    val target = option.phase2TargetPct?.let {
        "P1 ${pct(option.profitTargetPct)} · P2 ${pct(it)}"
    } ?: "Target ${pct(option.profitTargetPct)}"
    return "$target · Daily ${pct(option.dailyDrawdownPct)} · Max ${pct(option.overallDrawdownPct)} · Min ${option.minTradingDays} days"
}

@Composable
private fun DemoTag() {
    Box(
        Modifier
            .clip(PftShapes.Pill)
            .background(PftColors.Amber.copy(alpha = 0.16f))
            .border(1.dp, PftColors.Amber.copy(alpha = 0.45f), PftShapes.Pill)
            .padding(horizontal = 7.dp, vertical = 2.dp),
    ) {
        Text(
            "DEMO",
            style = NumericStyle.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
            color = PftColors.Amber,
        )
    }
}

@Composable
private fun AccountStat(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Eyebrow(label, PftColors.Dim)
        Spacer(Modifier.height(4.dp))
        Text(
            value,
            style = NumericStyle.copy(fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
            color = PftColors.Foreground,
            maxLines = 1,
        )
    }
}

private fun statusColor(status: String): Color = when (status) {
    "ACTIVE", "FUNDED", "PASSED", "PASSED_PHASE_1", "PASSED_PHASE_2" -> PftColors.Up
    "BREACHED" -> PftColors.Down
    else -> PftColors.Amber
}

private fun initials(name: String): String {
    val letters = name.trim()
        .split(Regex("\\s+"))
        .filter { it.isNotBlank() }
        .mapNotNull { part -> part.firstOrNull()?.uppercaseChar() }
        .take(2)
        .joinToString("")
    return letters.ifEmpty { "PT" }
}
