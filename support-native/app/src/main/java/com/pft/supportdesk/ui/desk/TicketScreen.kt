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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.SmartToy
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.supportdesk.core.QUICK_REPLIES
import com.pft.supportdesk.core.dayLabel
import com.pft.supportdesk.core.fillQuickReply
import com.pft.supportdesk.core.formatDate
import com.pft.supportdesk.core.formatTime
import com.pft.supportdesk.core.kycLabel
import com.pft.supportdesk.core.statusLabel
import com.pft.supportdesk.data.dto.StaffMessage
import com.pft.supportdesk.ui.components.Chip
import com.pft.supportdesk.ui.components.Eyebrow
import com.pft.supportdesk.ui.components.Fact
import com.pft.supportdesk.ui.components.GlassIconButton
import com.pft.supportdesk.ui.components.InitialsAvatar
import com.pft.supportdesk.ui.components.PftTextField
import com.pft.supportdesk.ui.components.clickableNoRipple
import com.pft.supportdesk.ui.components.panel
import com.pft.supportdesk.ui.components.statusColor
import com.pft.supportdesk.ui.theme.EyebrowStyle
import com.pft.supportdesk.ui.theme.NumericStyle
import com.pft.supportdesk.ui.theme.PftColors
import com.pft.supportdesk.ui.theme.PftShapes

private val STATUSES = listOf("OPEN", "IN_PROGRESS", "WAITING_FOR_USER", "WAITING_FOR_STAFF", "RESOLVED", "CLOSED")
private val PRIORITIES = listOf("LOW", "NORMAL", "HIGH", "URGENT")

private sealed interface MessageRow {
    data class Day(val label: String) : MessageRow
    data class Bubble(val message: StaffMessage) : MessageRow
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TicketScreen(state: DeskUiState, viewModel: DeskViewModel) {
    val detail = state.detail
    val active = detail?.ticket ?: state.tickets.firstOrNull { it.publicId == state.selectedId }
    val canWrite = state.user?.canWrite == true
    val isAssignee = active != null && viewModel.isAssignee(active)
    val canReply = canWrite && isAssignee
    val closed = active?.status == "CLOSED"

    var statusMenu by remember { mutableStateOf(false) }
    var priorityMenu by remember { mutableStateOf(false) }
    var detailsOpen by remember { mutableStateOf(false) }
    var quickSheet by remember { mutableStateOf(false) }

    val messages = detail?.messages?.items ?: emptyList()
    val rows = remember(messages) {
        val out = mutableListOf<MessageRow>()
        var lastDay: String? = null
        messages.forEach { message ->
            val day = dayLabel(message.createdAt)
            if (day != lastDay) {
                out.add(MessageRow.Day(day))
                lastDay = day
            }
            out.add(MessageRow.Bubble(message))
        }
        out
    }
    val listState = rememberLazyListState()
    LaunchedEffect(rows.size) {
        if (rows.isNotEmpty()) listState.animateScrollToItem(rows.lastIndex)
    }

    Column(
        Modifier
            .fillMaxSize()
            .statusBarsPadding(),
    ) {
        // Top bar
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GlassIconButton(
                icon = Icons.Filled.ArrowBack,
                contentDescription = "Back to queue",
                onClick = viewModel::back,
            )
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    active?.subject ?: "Ticket",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = PftColors.Foreground,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    "${active?.publicId.orEmpty()} · ${active?.category.orEmpty()} · opened ${formatDate(active?.createdAt)}",
                    style = NumericStyle.copy(fontSize = 9.sp),
                    color = PftColors.Muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Spacer(Modifier.width(6.dp))
            GlassIconButton(
                icon = Icons.Filled.Info,
                contentDescription = "Ticket details",
                onClick = { detailsOpen = true },
            )
            Spacer(Modifier.width(6.dp))
            GlassIconButton(
                icon = Icons.Filled.SmartToy,
                contentDescription = "Agent panel",
                onClick = viewModel::openAgent,
                tint = PftColors.Primary,
            )
        }

        // An unclaimed ticket is an order: accept or decline before replying.
        if (canWrite && active != null && active.assignedTo == null) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .panel(fill = PftColors.Amber.copy(alpha = 0.08f), border = PftColors.Amber.copy(alpha = 0.35f))
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Eyebrow("AVAILABLE ORDER", PftColors.Amber)
                    Spacer(Modifier.height(2.dp))
                    Text(
                        "Accept to become the only agent who can reply to this trader.",
                        style = MaterialTheme.typography.bodySmall,
                        color = PftColors.Muted,
                    )
                }
                Spacer(Modifier.width(6.dp))
                Button(
                    onClick = { viewModel.claimTicket(active.publicId) },
                    enabled = state.busyAction == null,
                    shape = PftShapes.Pill,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier.height(34.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = PftColors.Primary,
                        contentColor = PftColors.OnPrimary,
                    ),
                ) {
                    Text("Accept", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
                TextButton(
                    onClick = { viewModel.declineTicket(active.publicId) },
                    enabled = state.busyAction == null,
                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                ) {
                    Text("Decline", fontSize = 11.sp, color = PftColors.Muted)
                }
            }
            Spacer(Modifier.height(6.dp))
        }

        // Status and priority controls (only for the assignee)
        if (canReply) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Box {
                    Chip(
                        text = statusLabel(active.status),
                        color = statusColor(active.status),
                        selected = true,
                        onClick = { statusMenu = true },
                    )
                    DropdownMenu(
                        expanded = statusMenu,
                        onDismissRequest = { statusMenu = false },
                        containerColor = PftColors.Surface,
                    ) {
                        STATUSES.forEach { status ->
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        statusLabel(status),
                                        color = if (status == active.status) PftColors.Primary else PftColors.Foreground,
                                    )
                                },
                                onClick = {
                                    statusMenu = false
                                    if (status != active.status) viewModel.setStatus(status)
                                },
                            )
                        }
                    }
                }
                Box {
                    Chip(
                        text = active.priority,
                        color = priorityColor(active.priority),
                        selected = true,
                        onClick = { priorityMenu = true },
                    )
                    DropdownMenu(
                        expanded = priorityMenu,
                        onDismissRequest = { priorityMenu = false },
                        containerColor = PftColors.Surface,
                    ) {
                        PRIORITIES.forEach { priority ->
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        priority,
                                        color = if (priority == active.priority) PftColors.Primary else PftColors.Foreground,
                                    )
                                },
                                onClick = {
                                    priorityMenu = false
                                    if (priority != active.priority) viewModel.setPriority(priority)
                                },
                            )
                        }
                    }
                }
                if (active.status != "RESOLVED" && active.status != "CLOSED") {
                    Button(
                        onClick = viewModel::resolve,
                        enabled = state.busyAction == null,
                        shape = PftShapes.Pill,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                        modifier = Modifier.height(32.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PftColors.SurfaceHigh,
                            contentColor = PftColors.Up,
                        ),
                    ) {
                        Text("Resolve", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                } else {
                    Button(
                        onClick = viewModel::reopen,
                        enabled = state.busyAction == null,
                        shape = PftShapes.Pill,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                        modifier = Modifier.height(32.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PftColors.SurfaceHigh,
                            contentColor = PftColors.Foreground,
                        ),
                    ) {
                        Text("Reopen", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
                if (state.busyAction != null) {
                    Text(
                        "${state.busyAction}…",
                        style = NumericStyle.copy(fontSize = 10.sp),
                        color = PftColors.Muted,
                    )
                }
            }
            Spacer(Modifier.height(6.dp))
        }

        if (!canReply && active != null && active.assignedTo != null) {
            Text(
                "Assigned to ${active.assignedTo.name?.takeIf { it.isNotBlank() } ?: active.assignedTo.email} — you can read this order but cannot communicate with the trader.",
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Amber,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp)
                    .panel(fill = PftColors.Amber.copy(alpha = 0.07f), border = PftColors.Amber.copy(alpha = 0.25f))
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
            Spacer(Modifier.height(6.dp))
        }

        if (!canWrite) {
            Text(
                "Read-only role: you can read tickets but not reply or change them.",
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Amber,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .panel(fill = PftColors.Amber.copy(alpha = 0.07f), border = PftColors.Amber.copy(alpha = 0.25f))
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
            Spacer(Modifier.height(6.dp))
        }

        // Conversation
        Box(
            Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) {
            when {
                state.detailLoading && detail == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = PftColors.Primary, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                }

                state.detailError != null && detail == null -> Column(
                    Modifier
                        .fillMaxSize()
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    Text(state.detailError, style = MaterialTheme.typography.bodySmall, color = PftColors.Danger)
                    Spacer(Modifier.height(8.dp))
                    TextButton(onClick = { state.selectedId?.let(viewModel::openTicket) }) { Text("Retry") }
                }

                detail != null -> {
                    val messagePages = maxOf(
                        1,
                        (detail.messages.total + detail.messages.pageSize - 1) / maxOf(1, detail.messages.pageSize),
                    )
                    LazyColumn(
                        state = listState,
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        if (detail.messages.page > 1) {
                            item {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                                    TextButton(onClick = viewModel::loadOlderMessages) { Text("Load older messages", fontSize = 12.sp) }
                                }
                            }
                        }
                        items(rows) { row ->
                            when (row) {
                                is MessageRow.Day -> DaySeparator(row.label)
                                is MessageRow.Bubble -> MessageBubble(row.message, detail.ticket.trader.name)
                            }
                        }
                        if (detail.messages.page < messagePages) {
                            item {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                                    TextButton(onClick = viewModel::loadNewerMessages) { Text("Load newer messages", fontSize = 12.sp) }
                                }
                            }
                        }
                        if (rows.isEmpty()) {
                            item {
                                Text(
                                    "No messages yet.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = PftColors.Muted,
                                    modifier = Modifier.fillMaxWidth().padding(24.dp),
                                )
                            }
                        }
                    }
                }
            }
        }

        // Errors and notices
        if (state.actionError != null) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .panel(fill = PftColors.Danger.copy(alpha = 0.08f), border = PftColors.Danger.copy(alpha = 0.3f))
                    .padding(start = 10.dp, end = 2.dp, top = 6.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(state.actionError, style = MaterialTheme.typography.bodySmall, color = PftColors.Danger, modifier = Modifier.weight(1f))
                IconButton(onClick = viewModel::clearNotice) {
                    Icon(Icons.Filled.Close, contentDescription = "Dismiss", tint = PftColors.Danger, modifier = Modifier.size(16.dp))
                }
            }
        }
        if (state.notice != null) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .panel(fill = PftColors.Up.copy(alpha = 0.08f), border = PftColors.Up.copy(alpha = 0.3f))
                    .padding(start = 10.dp, end = 2.dp, top = 6.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(state.notice, style = MaterialTheme.typography.bodySmall, color = PftColors.Up, modifier = Modifier.weight(1f))
                IconButton(onClick = viewModel::clearNotice) {
                    Icon(Icons.Filled.Close, contentDescription = "Dismiss", tint = PftColors.Up, modifier = Modifier.size(16.dp))
                }
            }
        }

        // Composer — only the assignee can communicate with the trader.
        if (canReply) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 6.dp)
                    .imePadding()
                    .navigationBarsPadding(),
            ) {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .panel(shape = RoundedCornerShape(16.dp), fill = PftColors.Surface)
                        .padding(8.dp),
                ) {
                    PftTextField(
                        value = state.draft,
                        onValueChange = viewModel::setDraft,
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = if (closed) "Reopen the ticket before replying." else "Write a reply…",
                        enabled = !state.sending && !closed,
                        singleLine = false,
                        minLines = 2,
                        maxLines = 6,
                    )
                    Row(
                        Modifier.padding(top = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        TextButton(
                            onClick = { quickSheet = true },
                            enabled = !closed,
                        ) {
                            Icon(Icons.Filled.AutoAwesome, contentDescription = null, tint = PftColors.Muted, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Quick reply", fontSize = 11.sp, color = PftColors.Muted)
                        }
                        Spacer(Modifier.weight(1f))
                        if (state.draft.isNotEmpty()) {
                            Text(
                                "${state.draft.length} / 5000",
                                style = NumericStyle.copy(fontSize = 9.sp),
                                color = PftColors.Dim,
                            )
                            Spacer(Modifier.width(8.dp))
                        }
                        Button(
                            onClick = viewModel::sendReply,
                            enabled = !state.sending && state.draft.trim().isNotEmpty() && !closed,
                            shape = PftShapes.Pill,
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 0.dp),
                            modifier = Modifier.height(34.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = PftColors.Primary,
                                contentColor = PftColors.OnPrimary,
                                disabledContainerColor = PftColors.SurfaceHigh,
                                disabledContentColor = PftColors.Dim,
                            ),
                        ) {
                            Text(if (state.sending) "Sending…" else "Send", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }

    // Quick replies sheet
    if (quickSheet) {
        ModalBottomSheet(
            onDismissRequest = { quickSheet = false },
            containerColor = PftColors.Surface,
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        ) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 28.dp),
            ) {
                Eyebrow("CANNED REPLIES", PftColors.Dim)
                Spacer(Modifier.height(6.dp))
                QUICK_REPLIES.forEach { reply ->
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clickableNoRipple {
                                quickSheet = false
                                viewModel.insertQuickReply(fillQuickReply(reply.body, detail?.ticket?.trader?.name))
                            }
                            .padding(vertical = 10.dp),
                    ) {
                        Text(reply.label, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = PftColors.Foreground)
                        Text(
                            reply.body.take(100) + if (reply.body.length > 100) "…" else "",
                            style = MaterialTheme.typography.bodySmall,
                            color = PftColors.Muted,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }

    // Ticket details sheet
    if (detailsOpen && active != null) {
        val clipboard = LocalClipboardManager.current
        ModalBottomSheet(
            onDismissRequest = { detailsOpen = false },
            containerColor = PftColors.Surface,
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        ) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 28.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    InitialsAvatar(active.trader.name, active.trader.email, size = 42.dp)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            active.trader.name?.takeIf { it.isNotBlank() } ?: "Unnamed trader",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = PftColors.Foreground,
                        )
                        Text(
                            active.trader.email,
                            style = NumericStyle.copy(fontSize = 10.sp),
                            color = PftColors.Muted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                KycChip(active.trader.kycStatus)
                Spacer(Modifier.height(16.dp))
                Eyebrow("TICKET", PftColors.Dim)
                Spacer(Modifier.height(8.dp))
                Row {
                    Fact("Reference", active.publicId, Modifier.weight(1f))
                    IconButton(
                        onClick = { clipboard.setText(AnnotatedString(active.publicId)) },
                        modifier = Modifier.size(28.dp),
                    ) {
                        Icon(Icons.Filled.ContentCopy, contentDescription = "Copy reference", tint = PftColors.Muted, modifier = Modifier.size(14.dp))
                    }
                    Spacer(Modifier.width(8.dp))
                    Fact("Status", statusLabel(active.status), Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
                Row {
                    Fact("Category", active.category, Modifier.weight(1f))
                    Fact("Priority", active.priority, Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
                Fact("Opened", formatDate(active.createdAt))
                Spacer(Modifier.height(10.dp))
                Fact("Assignee", active.assignedTo?.let { it.name?.takeIf { n -> n.isNotBlank() } ?: it.email } ?: "Unassigned")
                if (canWrite && (active.assignedTo == null || isAssignee)) {
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = viewModel::assignMe,
                            enabled = state.busyAction == null,
                            shape = PftShapes.Pill,
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                            modifier = Modifier.height(34.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = PftColors.SurfaceHigh, contentColor = PftColors.Foreground),
                        ) {
                            Text("Assign to me", fontSize = 11.sp)
                        }
                        TextButton(
                            onClick = viewModel::unassign,
                            enabled = state.busyAction == null && active.assignedTo != null,
                        ) {
                            Text("Unassign", fontSize = 11.sp)
                        }
                    }
                }
                Spacer(Modifier.height(14.dp))
                Button(
                    onClick = {
                        detailsOpen = false
                        viewModel.openAgent()
                    },
                    modifier = Modifier.fillMaxWidth().height(42.dp),
                    shape = PftShapes.Field,
                    colors = ButtonDefaults.buttonColors(containerColor = PftColors.Primary, contentColor = PftColors.OnPrimary),
                ) {
                    Icon(Icons.Filled.SmartToy, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Open agent panel", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun DaySeparator(label: String) {
    if (label.isBlank()) return
    Row(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.weight(1f).height(1.dp).background(PftColors.BorderSoft))
        Text(
            label.uppercase(),
            style = EyebrowStyle.copy(fontSize = 8.sp, letterSpacing = 1.sp),
            color = PftColors.Dim,
            modifier = Modifier.padding(horizontal = 8.dp),
        )
        Box(Modifier.weight(1f).height(1.dp).background(PftColors.BorderSoft))
    }
}

@Composable
private fun MessageBubble(message: StaffMessage, traderName: String?) {
    val staff = message.senderType == "STAFF"
    val ai = message.senderType == "AI"
    val fill = when {
        staff -> PftColors.Primary.copy(alpha = 0.10f)
        ai -> PftColors.Highlight.copy(alpha = 0.08f)
        else -> PftColors.Surface
    }
    val border = when {
        staff -> PftColors.Primary.copy(alpha = 0.28f)
        ai -> PftColors.Highlight.copy(alpha = 0.30f)
        else -> PftColors.Border
    }
    val sender = when {
        staff -> "${message.senderName?.takeIf { it.isNotBlank() } ?: "Staff"} · PFT"
        ai -> "PFT Assistant"
        else -> traderName?.takeIf { it.isNotBlank() } ?: "Trader"
    }
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = if (staff) Arrangement.End else Arrangement.Start,
    ) {
        Column(
            Modifier
                .fillMaxWidth(0.88f)
                .panel(shape = RoundedCornerShape(16.dp), fill = fill, border = border)
                .padding(10.dp),
        ) {
            Text(sender, style = EyebrowStyle.copy(fontSize = 8.sp, letterSpacing = 1.sp), color = PftColors.Muted)
            Spacer(Modifier.height(4.dp))
            Text(
                message.body,
                style = MaterialTheme.typography.bodyMedium.copy(lineHeight = 19.sp),
                color = PftColors.Foreground,
            )
            Spacer(Modifier.height(4.dp))
            Text(formatTime(message.createdAt), style = NumericStyle.copy(fontSize = 9.sp), color = PftColors.Dim)
        }
    }
}

@Composable
private fun KycChip(status: String?) {
    val color = when (status) {
        "APPROVED" -> PftColors.Up
        "PENDING" -> PftColors.Amber
        "REJECTED" -> PftColors.Danger
        else -> PftColors.Dim
    }
    Chip(text = kycLabel(status), color = color, selected = status == "APPROVED" || status == "PENDING" || status == "REJECTED")
}

private fun priorityColor(priority: String) = when (priority) {
    "URGENT" -> PftColors.Danger
    "HIGH" -> PftColors.Amber
    "NORMAL" -> PftColors.Primary
    else -> PftColors.Muted
}
