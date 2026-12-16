package com.pft.supportdesk.ui.desk

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.supportdesk.core.Config
import com.pft.supportdesk.core.ageLabel
import com.pft.supportdesk.core.statusLabel
import com.pft.supportdesk.data.dto.Ticket
import com.pft.supportdesk.ui.components.Chip
import com.pft.supportdesk.ui.components.Eyebrow
import com.pft.supportdesk.ui.components.GlassIconButton
import com.pft.supportdesk.ui.components.InitialsAvatar
import com.pft.supportdesk.ui.components.PftTextField
import com.pft.supportdesk.ui.components.PriorityDot
import com.pft.supportdesk.ui.components.clickableNoRipple
import com.pft.supportdesk.ui.components.panel
import com.pft.supportdesk.ui.components.statusColor
import com.pft.supportdesk.ui.theme.EyebrowStyle
import com.pft.supportdesk.ui.theme.NumericStyle
import com.pft.supportdesk.ui.theme.PftColors

@Composable
fun QueueScreen(state: DeskUiState, viewModel: DeskViewModel) {
    var menuOpen by remember { mutableStateOf(false) }
    var alertsOpen by remember { mutableStateOf(false) }
    val totalPages = maxOf(1, (state.total + Config.PAGE_SIZE - 1) / Config.PAGE_SIZE)

    Box(Modifier.fillMaxSize()) {
        Column(
            Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding(),
        ) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .padding(start = 16.dp, end = 12.dp, top = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            "Support desk",
                            style = MaterialTheme.typography.titleLarge,
                            color = PftColors.Foreground,
                        )
                        Spacer(Modifier.width(8.dp))
                        LiveBadge()
                    }
                    Text(
                        "${state.user?.displayName.orEmpty()} · ${state.user?.role.orEmpty()}",
                        style = MaterialTheme.typography.bodySmall,
                        color = PftColors.Muted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                GlassIconButton(
                    icon = Icons.Filled.Notifications,
                    contentDescription = "Alerts",
                    onClick = { alertsOpen = true },
                    tint = if (state.unseen > 0) PftColors.Primary else PftColors.Muted,
                    badge = if (state.unseen > 0) state.unseen.toString() else null,
                )
                Spacer(Modifier.width(6.dp))
                GlassIconButton(
                    icon = Icons.Filled.Refresh,
                    contentDescription = "Refresh queue",
                    onClick = viewModel::refresh,
                )
                Spacer(Modifier.width(6.dp))
                Box {
                    GlassIconButton(
                        icon = Icons.Filled.MoreVert,
                        contentDescription = "More",
                        onClick = { menuOpen = true },
                    )
                    DropdownMenu(
                        expanded = menuOpen,
                        onDismissRequest = { menuOpen = false },
                        containerColor = PftColors.Surface,
                    ) {
                        DropdownMenuItem(
                            text = { Text("Escalated", color = PftColors.Foreground) },
                            onClick = {
                                menuOpen = false
                                viewModel.openEscalations()
                            },
                        )
                        if (state.user?.isAdmin == true) {
                            DropdownMenuItem(
                                text = { Text("AI audit", color = PftColors.Foreground) },
                                onClick = {
                                    menuOpen = false
                                    viewModel.openAudit()
                                },
                            )
                        }
                        DropdownMenuItem(
                            text = { Text(if (state.soundOn) "Alert sound: on" else "Alert sound: off", color = PftColors.Foreground) },
                            onClick = { viewModel.toggleSound() },
                        )
                        DropdownMenuItem(
                            text = { Text("Sign out", color = PftColors.Danger) },
                            onClick = {
                                menuOpen = false
                                viewModel.signOut()
                            },
                        )
                    }
                }
            }

            Spacer(Modifier.height(10.dp))
            PftTextField(
                value = state.query,
                onValueChange = viewModel::setQuery,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                placeholder = "Search subject, reference, trader…",
                leadingIcon = Icons.Filled.Search,
            )
            Spacer(Modifier.height(10.dp))

            Row(
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                DeskView.entries.forEach { view ->
                    val label = if (view == DeskView.NEEDS_REPLY && state.needsReplyCount != null) {
                        "${view.label} ${state.needsReplyCount}"
                    } else {
                        view.label
                    }
                    Chip(
                        text = label,
                        color = PftColors.Primary,
                        selected = state.view == view,
                        onClick = { viewModel.setView(view) },
                    )
                }
            }
            Spacer(Modifier.height(8.dp))

            if (state.listError != null) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .panel(fill = PftColors.Danger.copy(alpha = 0.08f), border = PftColors.Danger.copy(alpha = 0.3f))
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        state.listError,
                        style = MaterialTheme.typography.bodySmall,
                        color = PftColors.Danger,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = viewModel::refresh) { Text("Retry", fontSize = 12.sp) }
                }
                Spacer(Modifier.height(6.dp))
            }

            Box(
                Modifier
                    .weight(1f)
                    .fillMaxWidth(),
            ) {
                when {
                    state.loading && state.tickets.isEmpty() -> Box(
                        Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center,
                    ) {
                        CircularProgressIndicator(color = PftColors.Primary, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                    }

                    state.tickets.isEmpty() -> EmptyQueue()

                    else -> LazyColumn(
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 110.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(state.tickets, key = { it.publicId }) { ticket ->
                            TicketRow(
                                ticket = ticket,
                                unread = state.alerts.any { it.publicId == ticket.publicId },
                                onClick = { viewModel.openTicket(ticket.publicId) },
                            )
                        }
                        item {
                            Pagination(
                                page = state.page,
                                totalPages = totalPages,
                                onPrev = viewModel::prevPage,
                                onNext = viewModel::nextPage,
                            )
                        }
                    }
                }
            }
        }

        val latest = state.alerts.firstOrNull()
        if (latest != null) {
            NewTicketToast(
                alert = latest,
                count = state.alerts.size,
                onOpen = { viewModel.openTicket(latest.publicId) },
                onAccept = { viewModel.claimTicket(latest.publicId) },
                onDecline = { viewModel.declineTicket(latest.publicId) },
                onDismiss = { viewModel.dismissAlert(latest.publicId) },
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(12.dp),
            )
        }
    }

    if (alertsOpen) {
        AlertsDialog(
            state = state,
            viewModel = viewModel,
            onClose = { alertsOpen = false },
        )
    }
}

@Composable
private fun LiveBadge() {
    Row(
        Modifier
            .clip(com.pft.supportdesk.ui.theme.PftShapes.Pill)
            .background(PftColors.Highlight.copy(alpha = 0.1f))
            .padding(horizontal = 7.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(5.dp).clip(CircleShape).background(PftColors.Highlight))
        Spacer(Modifier.width(4.dp))
        Text(
            "LIVE",
            style = EyebrowStyle.copy(fontSize = 8.sp, letterSpacing = 1.2.sp),
            color = PftColors.Highlight,
        )
    }
}

@Composable
private fun TicketRow(ticket: Ticket, unread: Boolean, onClick: () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .panel(
                fill = if (unread) PftColors.Primary.copy(alpha = 0.07f) else PftColors.Surface,
                border = if (unread) PftColors.Primary.copy(alpha = 0.4f) else PftColors.Border,
            )
            .clickableNoRipple(onClick = onClick)
            .padding(12.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Box(Modifier.padding(top = 5.dp)) { PriorityDot(ticket.priority) }
            Spacer(Modifier.width(8.dp))
            Text(
                ticket.subject,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(8.dp))
            Text(
                ageLabel(ticket.updatedAt),
                style = NumericStyle.copy(fontSize = 10.sp),
                color = PftColors.Muted,
            )
        }
        Spacer(Modifier.height(6.dp))
        Row(
            Modifier.padding(start = 15.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            InitialsAvatar(ticket.trader.name, ticket.trader.email, size = 20.dp)
            Spacer(Modifier.width(6.dp))
            Text(
                ticket.trader.name?.takeIf { it.isNotBlank() } ?: ticket.trader.email,
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Muted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(6.dp))
            Text(
                ticket.category,
                style = EyebrowStyle.copy(fontSize = 8.sp, letterSpacing = 0.8.sp),
                color = PftColors.Dim,
            )
            Spacer(Modifier.width(8.dp))
            Text(
                statusLabel(ticket.status).uppercase(),
                style = EyebrowStyle.copy(fontSize = 8.sp, letterSpacing = 0.6.sp),
                color = statusColor(ticket.status),
            )
            if (ticket.assignedTo != null) {
                Spacer(Modifier.width(6.dp))
                Text(
                    com.pft.supportdesk.core.initials(ticket.assignedTo.name, ticket.assignedTo.email),
                    style = NumericStyle.copy(fontSize = 9.sp),
                    color = PftColors.Dim,
                )
            }
            if (unread) {
                Spacer(Modifier.width(6.dp))
                Box(Modifier.size(6.dp).clip(CircleShape).background(PftColors.Down))
            }
        }
    }
}

@Composable
private fun EmptyQueue() {
    Column(
        Modifier
            .fillMaxSize()
            .padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            Modifier
                .size(46.dp)
                .panel(fill = PftColors.SurfaceHigh),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Filled.Inbox, contentDescription = null, tint = PftColors.Muted, modifier = Modifier.size(20.dp))
        }
        Spacer(Modifier.height(12.dp))
        Text("Nothing here", style = MaterialTheme.typography.titleMedium, color = PftColors.Foreground)
        Spacer(Modifier.height(4.dp))
        Text(
            "No tickets match this view. Try another saved view or clear the search.",
            style = MaterialTheme.typography.bodySmall,
            color = PftColors.Muted,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        )
    }
}

@Composable
private fun Pagination(page: Int, totalPages: Int, onPrev: () -> Unit, onNext: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(top = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        TextButton(onClick = onPrev, enabled = page > 1) { Text("Prev", fontSize = 12.sp) }
        Text(
            "Page $page of $totalPages",
            style = NumericStyle.copy(fontSize = 11.sp),
            color = PftColors.Muted,
            modifier = Modifier.padding(horizontal = 8.dp),
        )
        TextButton(onClick = onNext, enabled = page < totalPages) { Text("Next", fontSize = 12.sp) }
    }
}

@Composable
private fun NewTicketToast(
    alert: DeskAlert,
    count: Int,
    onOpen: () -> Unit,
    onAccept: () -> Unit,
    onDecline: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier
            .fillMaxWidth()
            .panel(fill = PftColors.SurfaceHigh, border = PftColors.Primary.copy(alpha = 0.5f))
            .padding(start = 12.dp, end = 4.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(PftColors.Primary))
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(
                if (count > 1) "NEW TICKETS · $count" else "NEW TICKET",
                style = EyebrowStyle.copy(fontSize = 9.sp, letterSpacing = 1.2.sp),
                color = PftColors.Primary,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                alert.subject,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color = PftColors.Foreground,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                alert.trader,
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Muted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        TextButton(onClick = onAccept, contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp)) {
            Text("Accept", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
        }
        TextButton(onClick = onDecline, contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)) {
            Text("Decline", fontSize = 11.sp, color = PftColors.Muted)
        }
        TextButton(onClick = onOpen, contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)) {
            Text("Open", fontSize = 11.sp)
        }
        IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
            Icon(Icons.Filled.Close, contentDescription = "Dismiss", tint = PftColors.Muted, modifier = Modifier.size(18.dp))
        }
    }
}

@Composable
private fun AlertsDialog(state: DeskUiState, viewModel: DeskViewModel, onClose: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        containerColor = PftColors.Surface,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("New ticket alerts", color = PftColors.Foreground, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                TextButton(onClick = viewModel::toggleSound) {
                    Text(if (state.soundOn) "Sound on" else "Sound off", fontSize = 11.sp)
                }
            }
        },
        text = {
            Column {
                Text(
                    "Alerts fire for tickets created after you opened the desk. System notifications work when the app is in the background; a 15-minute background check also runs while the app is closed.",
                    style = MaterialTheme.typography.bodySmall,
                    color = PftColors.Muted,
                )
                Spacer(Modifier.height(10.dp))
                if (state.alerts.isEmpty()) {
                    Text(
                        "No new tickets since you opened the desk.",
                        style = MaterialTheme.typography.bodySmall,
                        color = PftColors.Dim,
                        modifier = Modifier
                            .fillMaxWidth()
                            .panel(fill = PftColors.SurfaceHigh, border = PftColors.BorderSoft)
                            .padding(12.dp),
                    )
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        state.alerts.forEach { alert ->
                            Row(
                                Modifier
                                    .fillMaxWidth()
                                    .panel(fill = PftColors.SurfaceHigh, border = PftColors.Border)
                                    .clickableNoRipple {
                                        onClose()
                                        viewModel.openTicket(alert.publicId)
                                    }
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(Modifier.weight(1f)) {
                                    Text(alert.subject, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = PftColors.Foreground, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(alert.trader, style = MaterialTheme.typography.bodySmall, color = PftColors.Muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                                TextButton(
                                    onClick = {
                                        onClose()
                                        viewModel.claimTicket(alert.publicId)
                                    },
                                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                                ) {
                                    Text("Accept", fontSize = 11.sp)
                                }
                                TextButton(
                                    onClick = { viewModel.dismissAlert(alert.publicId) },
                                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                                ) {
                                    Text("Seen", fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                viewModel.dismissAllAlerts()
                onClose()
            }) { Text("Mark all as seen") }
        },
        dismissButton = {
            TextButton(onClick = onClose) { Text("Close") }
        },
    )
}
