package com.pft.supportdesk.ui.desk

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.supportdesk.core.formatTime
import com.pft.supportdesk.data.dto.AuditItem
import com.pft.supportdesk.data.dto.EscalationItem
import com.pft.supportdesk.ui.components.Chip
import com.pft.supportdesk.ui.components.Eyebrow
import com.pft.supportdesk.ui.components.GlassIconButton
import com.pft.supportdesk.ui.components.clickableNoRipple
import com.pft.supportdesk.ui.components.panel
import com.pft.supportdesk.ui.theme.NumericStyle
import com.pft.supportdesk.ui.theme.PftColors

@Composable
fun EscalationsScreen(state: DeskUiState, viewModel: DeskViewModel) {
    Column(
        Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GlassIconButton(Icons.Filled.ArrowBack, "Back", onClick = viewModel::back)
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Text("Escalations", style = MaterialTheme.typography.titleLarge, color = PftColors.Foreground)
                Text(
                    "Tickets where the assistant asked for a human decision.",
                    style = MaterialTheme.typography.bodySmall,
                    color = PftColors.Muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        when {
            state.escalationsLoading && state.escalations == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = PftColors.Primary, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
            }

            state.escalationsError != null && state.escalations == null -> Column(
                Modifier.fillMaxSize().padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Text(state.escalationsError, style = MaterialTheme.typography.bodySmall, color = PftColors.Danger)
                Spacer(Modifier.height(8.dp))
                TextButton(onClick = viewModel::loadEscalations) { Text("Retry") }
            }

            state.escalations.isNullOrEmpty() -> Text(
                "No active escalations.",
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Muted,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp)
                    .panel(fill = PftColors.Surface, border = PftColors.BorderSoft)
                    .padding(24.dp),
            )

            else -> LazyColumn(
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(state.escalations, key = { it.escalation.publicId }) { item ->
                    EscalationCard(item) {
                        item.ticket?.let { viewModel.openTicket(it.publicId) }
                    }
                }
            }
        }
    }
}

@Composable
private fun EscalationCard(item: EscalationItem, onClick: () -> Unit) {
    val ticket = item.ticket
    Column(
        Modifier
            .fillMaxWidth()
            .panel()
            .clickableNoRipple(enabled = ticket != null, onClick = onClick)
            .padding(12.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Text(
                ticket?.subject ?: item.escalation.publicId,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(8.dp))
            Chip(text = item.escalation.requestedAction, color = PftColors.Amber, selected = true)
        }
        Spacer(Modifier.height(6.dp))
        Text(
            item.escalation.reason,
            style = MaterialTheme.typography.bodySmall,
            color = PftColors.Muted,
            maxLines = 3,
            overflow = TextOverflow.Ellipsis,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            "${ticket?.trader?.email?.let { "$it · " }.orEmpty()}raised ${formatTime(item.escalation.raisedAt)}",
            style = NumericStyle.copy(fontSize = 9.sp),
            color = PftColors.Dim,
        )
    }
}

@Composable
fun AuditScreen(state: DeskUiState, viewModel: DeskViewModel) {
    Column(
        Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GlassIconButton(Icons.Filled.ArrowBack, "Back", onClick = viewModel::back)
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Text("AI answers · last 24h", style = MaterialTheme.typography.titleLarge, color = PftColors.Foreground)
                Text(
                    "Requests that reached the AI chat, including blocked or downgraded answers.",
                    style = MaterialTheme.typography.bodySmall,
                    color = PftColors.Muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        when {
            state.auditLoading && state.auditItems == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = PftColors.Primary, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
            }

            state.auditError != null && state.auditItems == null -> Column(
                Modifier.fillMaxSize().padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Text(state.auditError, style = MaterialTheme.typography.bodySmall, color = PftColors.Danger)
                Spacer(Modifier.height(8.dp))
                TextButton(onClick = viewModel::loadAudit) { Text("Retry") }
            }

            state.auditItems.isNullOrEmpty() -> Text(
                "No AI answers in the last 24 hours.",
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Muted,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp)
                    .panel(fill = PftColors.Surface, border = PftColors.BorderSoft)
                    .padding(24.dp),
            )

            else -> LazyColumn(
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(state.auditItems) { item -> AuditCard(item) }
            }
        }
    }
}

@Composable
private fun AuditCard(item: AuditItem) {
    Column(
        Modifier
            .fillMaxWidth()
            .panel()
            .padding(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Eyebrow("${formatTime(item.createdAt)} · ${item.category ?: "—"}", PftColors.Muted, Modifier.weight(1f))
            if (item.grounding != null) {
                Chip(text = item.grounding, color = PftColors.Amber, selected = true)
            }
        }
        Spacer(Modifier.height(6.dp))
        if (item.answer != null) {
            Text(item.answer, style = MaterialTheme.typography.bodySmall, color = PftColors.Foreground)
        } else {
            Text("No answer stored (downgraded).", style = MaterialTheme.typography.bodySmall, color = PftColors.Muted)
        }
        if (item.citations.isNotEmpty()) {
            Spacer(Modifier.height(6.dp))
            Text(
                item.citations.joinToString(", ") { "§$it" },
                style = NumericStyle.copy(fontSize = 9.sp),
                color = PftColors.Dim,
            )
        }
    }
}
