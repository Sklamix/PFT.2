package com.pft.terminal.ui.quotes

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.pft.terminal.core.clockTime
import com.pft.terminal.core.money
import com.pft.terminal.core.price
import com.pft.terminal.core.signedMoney
import com.pft.terminal.data.dto.AccountView
import com.pft.terminal.ui.theme.NumericStyle
import com.pft.terminal.ui.theme.PftColors

@Composable
fun QuotesScreen(
    state: QuotesUiState,
    traderName: String?,
    onSignOut: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(PftColors.Background),
    ) {
        AccountHeader(
            account = state.account,
            traderName = traderName,
            stale = state.stale,
            at = state.at,
            onSignOut = onSignOut,
        )

        if (state.error != null) {
            Text(
                state.error,
                color = PftColors.Down,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
        ) {
            HeaderCell("SYMBOL", 1.4f, TextAlign.Start)
            HeaderCell("BID", 1f, TextAlign.End)
            HeaderCell("ASK", 1f, TextAlign.End)
            HeaderCell("SPREAD", 0.9f, TextAlign.End)
        }
        HorizontalDivider(color = PftColors.Border)

        if (state.rows.isEmpty()) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                if (state.error == null) {
                    CircularProgressIndicator(color = PftColors.Primary, modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                } else {
                    Text("No prices available", color = PftColors.Muted)
                }
            }
        } else {
            LazyColumn(modifier = Modifier.fillMaxSize()) {
                items(state.rows, key = { it.quote.symbol }) { row ->
                    QuoteLine(row)
                    HorizontalDivider(color = PftColors.Border.copy(alpha = 0.5f))
                }
            }
        }
    }
}

@Composable
private fun AccountHeader(
    account: AccountView?,
    traderName: String?,
    stale: Boolean,
    at: Long,
    onSignOut: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(PftColors.Surface)
            .padding(horizontal = 16.dp, vertical = 14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(
                    account?.displayId ?: "—",
                    style = MaterialTheme.typography.labelSmall,
                    color = PftColors.Muted,
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    traderName ?: "",
                    style = MaterialTheme.typography.bodyMedium,
                    color = PftColors.Foreground,
                )
            }
            if (stale && at > 0) {
                Text(
                    "STALE ${clockTime(at)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = PftColors.Down,
                    modifier = Modifier
                        .background(PftColors.Down.copy(alpha = 0.12f), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                )
            }
            IconButton(onClick = onSignOut) {
                Icon(Icons.Filled.Logout, contentDescription = "Sign out", tint = PftColors.Muted)
            }
        }

        Spacer(Modifier.height(10.dp))
        Row(verticalAlignment = Alignment.Bottom) {
            Text(
                account?.let { money(it.equity) } ?: "—",
                style = MaterialTheme.typography.headlineSmall.copy(fontFamily = NumericStyle.fontFamily),
                color = PftColors.Foreground,
            )
            Spacer(Modifier.size(8.dp))
            Text(
                account?.let { signedMoney(it.floatingPnl) } ?: "",
                style = MaterialTheme.typography.bodyMedium.copy(fontFamily = NumericStyle.fontFamily),
                color = when {
                    account == null -> PftColors.Muted
                    account.floatingPnl > 0 -> PftColors.Up
                    account.floatingPnl < 0 -> PftColors.Down
                    else -> PftColors.Muted
                },
            )
        }

        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Metric("BALANCE", account?.let { money(it.balance) } ?: "—")
            Metric("FREE MARGIN", account?.let { money(it.freeMargin) } ?: "—")
            Metric("DAILY BUFFER", account?.let { money(it.dailyBufferUsd) } ?: "—")
        }
    }
}

@Composable
private fun Metric(label: String, value: String) {
    Column {
        Text(label, style = MaterialTheme.typography.labelSmall, color = PftColors.Muted)
        Spacer(Modifier.height(2.dp))
        Text(value, style = NumericStyle.copy(fontSize = MaterialTheme.typography.bodyMedium.fontSize), color = PftColors.Foreground)
    }
}

@Composable
private fun RowScope.HeaderCell(label: String, weight: Float, align: TextAlign) {
    Text(
        label,
        style = MaterialTheme.typography.labelSmall,
        color = PftColors.Muted,
        textAlign = align,
        modifier = Modifier.weight(weight),
    )
}

@Composable
private fun QuoteLine(row: QuoteRow) {
    val quote = row.quote
    val tint = when (row.direction) {
        1 -> PftColors.Up
        -1 -> PftColors.Down
        else -> PftColors.Foreground
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            quote.symbol,
            style = NumericStyle.copy(fontWeight = FontWeight.SemiBold),
            color = PftColors.Foreground,
            modifier = Modifier.weight(1.4f),
        )
        Text(
            price(quote.bid),
            style = NumericStyle,
            color = tint,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(1f),
        )
        Text(
            price(quote.ask),
            style = NumericStyle,
            color = tint,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(1f),
        )
        Text(
            money(quote.spread, if (quote.bid >= 100.0) 2 else 5),
            style = NumericStyle.copy(fontSize = MaterialTheme.typography.bodyMedium.fontSize),
            color = PftColors.Muted,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(0.9f),
        )
    }
}
