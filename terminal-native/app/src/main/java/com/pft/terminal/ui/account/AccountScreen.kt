package com.pft.terminal.ui.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.terminal.core.money
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.ui.chart.OutlineButton
import com.pft.terminal.ui.components.Chip
import com.pft.terminal.ui.components.Eyebrow
import com.pft.terminal.ui.components.panel
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors
import com.pft.terminal.ui.theme.PftGradients
import com.pft.terminal.ui.theme.PftShapes

/**
 * The Account tab while signed in: who is signed in, which trading account is
 * live, and the way out. Signing in itself lives in the same tab when there is
 * no session — the terminal never blocks on a login gate.
 */
@Composable
fun AccountScreen(
    traderName: String?,
    account: AccountView?,
    onSignOut: () -> Unit,
) {
    val name = traderName?.takeIf { it.isNotBlank() } ?: "Trader"
    val status = account?.status?.takeIf { it.isNotBlank() }
    val statusColor = when (status) {
        "ACTIVE", "FUNDED" -> PftColors.Up
        "BREACHED" -> PftColors.Down
        else -> PftColors.Amber
    }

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
                if (status != null) {
                    Chip(status, statusColor)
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
                Text(
                    account?.displayId?.takeIf { it.isNotBlank() } ?: "—",
                    style = NumericStyle.copy(fontSize = 22.sp, fontWeight = FontWeight.Bold),
                    color = PftColors.Foreground,
                )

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
            }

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

private fun initials(name: String): String {
    val letters = name.trim()
        .split(Regex("\\s+"))
        .filter { it.isNotBlank() }
        .mapNotNull { part -> part.firstOrNull()?.uppercaseChar() }
        .take(2)
        .joinToString("")
    return letters.ifEmpty { "PT" }
}
