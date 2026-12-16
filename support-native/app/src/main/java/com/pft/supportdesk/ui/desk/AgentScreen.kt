package com.pft.supportdesk.ui.desk

import android.app.DatePickerDialog
import android.app.TimePickerDialog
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pft.supportdesk.core.SupportBrief
import com.pft.supportdesk.core.formatDate
import com.pft.supportdesk.core.formatTime
import com.pft.supportdesk.data.AppGraph
import com.pft.supportdesk.data.dto.RuleSection
import com.pft.supportdesk.ui.components.Chip
import com.pft.supportdesk.ui.components.Eyebrow
import com.pft.supportdesk.ui.components.GlassIconButton
import com.pft.supportdesk.ui.components.PftTextField
import com.pft.supportdesk.ui.components.clickableNoRipple
import com.pft.supportdesk.ui.components.panel
import com.pft.supportdesk.ui.theme.EyebrowStyle
import com.pft.supportdesk.ui.theme.NumericStyle
import com.pft.supportdesk.ui.theme.PftColors
import com.pft.supportdesk.ui.theme.PftShapes
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private val ESCALATION_ACTIONS = listOf(
    "PROVISION_CHALLENGE_ACCOUNT" to "Provision challenge account",
    "PAYOUT_MANUAL_REVIEW" to "Payout manual review",
    "ACCOUNT_STATE_FIX" to "Fix account state",
    "OTHER_HUMAN_DECISION" to "Other human decision",
)

private sealed interface AgentActionDialog {
    data object ResendPassword : AgentActionDialog
    data object ResolveEscalation : AgentActionDialog
    data class FileAppeal(val accounts: List<Pair<String, String>>) : AgentActionDialog
    data class SetReminder(val initialAt: Long) : AgentActionDialog
    data object EscalateSenior : AgentActionDialog
}

@Composable
fun AgentScreen(state: DeskUiState, viewModel: DeskViewModel, graph: AppGraph) {
    val active = state.detail?.ticket ?: state.tickets.firstOrNull { it.publicId == state.selectedId }
    var dialog by remember { mutableStateOf<AgentActionDialog?>(null) }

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
            GlassIconButton(Icons.Filled.ArrowBack, "Back to ticket", onClick = viewModel::back)
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Text("Agent", style = MaterialTheme.typography.titleLarge, color = PftColors.Foreground)
                Text(
                    "${active?.subject.orEmpty()} · ${active?.publicId.orEmpty()}",
                    style = NumericStyle.copy(fontSize = 9.sp),
                    color = PftColors.Muted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            GlassIconButton(Icons.Filled.Refresh, "Reload agent", onClick = viewModel::loadAgent)
        }

        Row(
            Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            AgentTab.entries.forEach { tab ->
                Chip(
                    text = tab.label,
                    color = PftColors.Primary,
                    selected = state.agentTab == tab,
                    onClick = { viewModel.setAgentTab(tab) },
                )
            }
        }
        Spacer(Modifier.height(8.dp))

        Box(
            Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) {
            when (state.agentTab) {
                AgentTab.SNAPSHOT -> SnapshotTab(state, viewModel)
                AgentTab.BRIEF -> BriefTab(state, viewModel)
                AgentTab.RULES -> RulesTab(state, viewModel, graph)
                AgentTab.ASSIST -> AssistTab(
                    state = state,
                    viewModel = viewModel,
                    onFileAppeal = { accounts -> dialog = AgentActionDialog.FileAppeal(accounts) },
                    onResendPassword = { dialog = AgentActionDialog.ResendPassword },
                    onSetReminder = { dialog = AgentActionDialog.SetReminder(System.currentTimeMillis() + 3_600_000L) },
                    onResolveEscalation = { dialog = AgentActionDialog.ResolveEscalation },
                    onEscalateSenior = { dialog = AgentActionDialog.EscalateSenior },
                )
                AgentTab.HISTORY -> HistoryTab(state)
            }
        }
    }

    dialog?.let { current ->
        AgentActionDialogHost(current, viewModel) { dialog = null }
    }
}

// ---- Snapshot -------------------------------------------------------------

private fun JsonObject.str(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull

private fun JsonObject.array(key: String): JsonArray? = this[key] as? JsonArray

private fun JsonObject.obj(key: String): JsonObject? = this[key] as? JsonObject

private fun JsonObject.entriesOf(key: String): List<JsonObject> =
    array(key)?.mapNotNull { it as? JsonObject } ?: emptyList()

private fun snapshotSummary(snapshot: JsonObject): String {
    val parts = mutableListOf<String>()
    val breaches = snapshot.array("breaches")?.size ?: 0
    if (breaches > 0) parts += "$breaches breach${if (breaches > 1) "es" else ""}"
    if (snapshot.entriesOf("payouts").any { it.str("status") == "PENDING" }) parts += "payout pending"
    val recovery = snapshot.obj("payments")?.array("recovery") ?: JsonArray(emptyList())
    val openRecovery = recovery.count { (it as? JsonObject)?.str("status") != "RESOLVED" }
    if (openRecovery > 0) parts += "$openRecovery payment recovery"
    val incidents = snapshot.array("incidents")?.size ?: 0
    if (incidents > 0) parts += "$incidents active incident(s)"
    val entries30 = snapshot.obj("journal")?.str("entries30d")?.toIntOrNull() ?: 0
    if (entries30 > 0) parts += "$entries30 journal entries (30d)"
    return if (parts.isEmpty()) "No notable signals." else parts.joinToString(" · ")
}

@Composable
private fun SnapshotTab(state: DeskUiState, viewModel: DeskViewModel) {
    val snapshot = state.agentSnapshot
    when {
        state.agentLoading && snapshot == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = PftColors.Primary, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
        }

        state.agentError != null && snapshot == null -> Column(
            Modifier.fillMaxSize().padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Text(state.agentError, style = MaterialTheme.typography.bodySmall, color = PftColors.Danger)
            Spacer(Modifier.height(8.dp))
            TextButton(onClick = viewModel::loadAgent) { Text("Retry") }
        }

        snapshot == null -> Text(
            "Snapshot unavailable.",
            style = MaterialTheme.typography.bodySmall,
            color = PftColors.Muted,
            modifier = Modifier.padding(24.dp),
        )

        else -> LazyColumn(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                Text(
                    snapshotSummary(snapshot),
                    style = MaterialTheme.typography.bodySmall,
                    color = PftColors.Foreground,
                    modifier = Modifier
                        .fillMaxWidth()
                        .panel(fill = PftColors.SurfaceHigh, border = PftColors.Border)
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                )
            }
            val escalation = snapshot.obj("escalation")
            if (escalation != null) {
                item { EscalationInfoCard(escalation) }
            }
            val incidents = snapshot.array("incidents")
            if (incidents != null && incidents.isNotEmpty()) {
                item {
                    val titles = incidents.mapNotNull { (it as? JsonObject)?.str("title") }
                    Text(
                        "Active incidents: ${titles.joinToString(" · ")}",
                        style = MaterialTheme.typography.bodySmall,
                        color = PftColors.Amber,
                        modifier = Modifier
                            .fillMaxWidth()
                            .panel(fill = PftColors.Amber.copy(alpha = 0.08f), border = PftColors.Amber.copy(alpha = 0.3f))
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    )
                }
            }
            val sections = listOf(
                "Accounts" to "accounts",
                "Objectives" to "objectives",
                "Breaches" to "breaches",
                "Payouts (read-only)" to "payouts",
                "Trades" to "trades",
                "Payments" to "payments",
                "Certificates" to "certificates",
            )
            items(sections) { (title, key) ->
                SnapshotSection(title, snapshot[key])
            }
        }
    }
}

@Composable
private fun EscalationInfoCard(escalation: JsonObject) {
    Column(
        Modifier
            .fillMaxWidth()
            .panel(fill = PftColors.Amber.copy(alpha = 0.08f), border = PftColors.Amber.copy(alpha = 0.35f))
            .padding(10.dp),
    ) {
        Eyebrow(escalation.str("requestedAction") ?: "ESCALATION", PftColors.Amber)
        Spacer(Modifier.height(4.dp))
        Text(
            escalation.str("reason") ?: "",
            style = MaterialTheme.typography.bodySmall,
            color = PftColors.Foreground,
        )
        Spacer(Modifier.height(4.dp))
        Text(
            formatDate(escalation.str("raisedAt")),
            style = NumericStyle.copy(fontSize = 9.sp),
            color = PftColors.Muted,
        )
    }
}

@Composable
private fun SnapshotSection(title: String, value: JsonElement?) {
    var open by remember { mutableStateOf(false) }
    val countLabel = when (value) {
        null -> "empty"
        is JsonArray -> if (value.isEmpty()) "empty" else value.size.toString()
        is JsonObject -> if (value.isEmpty()) "empty" else "data"
        else -> "data"
    }
    Column(
        Modifier
            .fillMaxWidth()
            .panel(fill = PftColors.Surface, border = PftColors.Border)
            .clickableNoRipple { open = !open },
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Eyebrow(title.uppercase(), PftColors.Muted, Modifier.weight(1f))
            Text(countLabel, style = NumericStyle.copy(fontSize = 10.sp), color = PftColors.Dim)
            Spacer(Modifier.width(4.dp))
            Icon(
                if (open) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                contentDescription = if (open) "Collapse" else "Expand",
                tint = PftColors.Muted,
                modifier = Modifier.size(16.dp),
            )
        }
        if (open && value != null) {
            val pretty = remember(value) {
                runCatching {
                    Json { prettyPrint = true }.encodeToString(JsonElement.serializer(), value)
                }.getOrElse { value.toString() }
            }
            Box(
                Modifier
                    .fillMaxWidth()
                    .heightIn(max = 240.dp)
                    .background(PftColors.Background.copy(alpha = 0.5f))
                    .verticalScroll(rememberScrollState())
                    .padding(10.dp),
            ) {
                Text(
                    pretty,
                    style = NumericStyle.copy(fontSize = 10.sp, lineHeight = 15.sp),
                    color = PftColors.Muted,
                )
            }
        }
    }
}

// ---- Brief ----------------------------------------------------------------

private fun briefSourceLabel(source: String): String = when (source) {
    "agent" -> "Agent-suggested"
    "user" -> "User-requested"
    else -> "System fallback"
}

private fun briefInsertText(brief: SupportBrief): String = buildString {
    append("Reason: ").append(brief.reason).append('\n')
    append("Source: ").append(brief.source).append(" · v").append(brief.rulesVersion)
}

private fun briefHistoryText(brief: SupportBrief): String =
    brief.history.joinToString("\n") { turn ->
        "${if (turn.role == "user") "Trader" else "Assistant"}: ${turn.content}"
    }

@Composable
private fun BriefTab(state: DeskUiState, viewModel: DeskViewModel) {
    val brief = state.brief
    if (brief == null) {
        Column(
            Modifier.fillMaxSize().padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Text("No AI brief on this ticket.", style = MaterialTheme.typography.bodySmall, color = PftColors.Muted)
        }
        return
    }
    LazyColumn(
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Column(
                Modifier
                    .fillMaxWidth()
                    .panel(fill = PftColors.Amber.copy(alpha = 0.08f), border = PftColors.Amber.copy(alpha = 0.35f))
                    .padding(12.dp),
            ) {
                Eyebrow("WHY THE AI HANDED OFF", PftColors.Amber)
                Spacer(Modifier.height(4.dp))
                Text(brief.reason, style = MaterialTheme.typography.bodyMedium, color = PftColors.Foreground)
                Spacer(Modifier.height(4.dp))
                Text(
                    "${briefSourceLabel(brief.source)} · v${brief.rulesVersion}",
                    style = NumericStyle.copy(fontSize = 9.sp),
                    color = PftColors.Muted,
                )
                Spacer(Modifier.height(8.dp))
                TextButton(
                    onClick = {
                        viewModel.insertQuickReply(briefInsertText(brief))
                        viewModel.back()
                    },
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                ) {
                    Text("Insert into reply", fontSize = 11.sp)
                }
            }
        }
        if (brief.history.isNotEmpty()) {
            item {
                Column(Modifier.fillMaxWidth()) {
                    Eyebrow("LAST TURNS", PftColors.Dim)
                    Spacer(Modifier.height(6.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        brief.history.forEach { turn ->
                            Column(
                                Modifier
                                    .fillMaxWidth()
                                    .panel(fill = PftColors.Surface, border = PftColors.BorderSoft)
                                    .padding(10.dp),
                            ) {
                                Text(
                                    if (turn.role == "user") "Trader" else "Assistant",
                                    style = EyebrowStyle.copy(fontSize = 8.sp),
                                    color = if (turn.role == "user") PftColors.Primary else PftColors.Highlight,
                                )
                                Spacer(Modifier.height(3.dp))
                                Text(turn.content, style = MaterialTheme.typography.bodySmall, color = PftColors.Foreground)
                            }
                        }
                    }
                    TextButton(
                        onClick = {
                            viewModel.insertQuickReply(briefHistoryText(brief))
                            viewModel.back()
                        },
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                    ) {
                        Text("Insert turns into reply", fontSize = 11.sp)
                    }
                }
            }
        }
        item {
            Column(
                Modifier
                    .fillMaxWidth()
                    .panel(fill = PftColors.Surface, border = PftColors.Border)
                    .padding(12.dp),
            ) {
                Eyebrow("TRADER CONTEXT", PftColors.Dim)
                Spacer(Modifier.height(6.dp))
                Text("KYC: ${brief.kycStatus}", style = MaterialTheme.typography.bodySmall, color = PftColors.Foreground)
                brief.accounts.forEach { account ->
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "${account.displayId} · ${account.phase} · ${account.status} · \$${account.planSize.toInt()}",
                        style = NumericStyle.copy(fontSize = 10.sp),
                        color = PftColors.Muted,
                    )
                }
            }
        }
    }
}

// ---- Rules ----------------------------------------------------------------

@Composable
private fun RulesTab(state: DeskUiState, viewModel: DeskViewModel, graph: AppGraph) {
    val rulebook = remember { graph.rules.rulebook }
    var query by remember { mutableStateOf("") }
    var expanded by remember { mutableStateOf<Int?>(null) }
    val filtered = remember(query) {
        val needle = query.trim().lowercase()
        if (needle.isEmpty()) {
            rulebook.sections
        } else {
            rulebook.sections.filter { section ->
                "${section.title} ${section.markdown} ${section.keywords.joinToString(" ")}".lowercase().contains(needle)
            }
        }
    }
    Column(Modifier.fillMaxSize()) {
        Text(
            "Rules v${rulebook.version} · effective ${rulebook.effective ?: "—"}",
            style = EyebrowStyle.copy(fontSize = 9.sp),
            color = PftColors.Dim,
            modifier = Modifier.padding(horizontal = 16.dp),
        )
        Spacer(Modifier.height(8.dp))
        PftTextField(
            value = query,
            onValueChange = { query = it },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            placeholder = "Search rules…",
            leadingIcon = Icons.Filled.Search,
        )
        Spacer(Modifier.height(8.dp))
        LazyColumn(
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            items(filtered, key = { it.num }) { section ->
                RuleCard(
                    section = section,
                    open = expanded == section.num,
                    onToggle = { expanded = if (expanded == section.num) null else section.num },
                    onInsert = {
                        viewModel.insertQuickReply("§${section.num} ${section.title}\n${section.markdown}")
                        viewModel.back()
                    },
                )
            }
        }
    }
}

@Composable
private fun RuleCard(section: RuleSection, open: Boolean, onToggle: () -> Unit, onInsert: () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .panel(fill = PftColors.Surface, border = PftColors.Border)
            .clickableNoRipple(onClick = onToggle),
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("§${section.num}", style = NumericStyle.copy(fontSize = 10.sp), color = PftColors.Primary)
            Spacer(Modifier.width(8.dp))
            Text(
                section.title,
                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                color = PftColors.Foreground,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Icon(
                if (open) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                contentDescription = if (open) "Collapse" else "Expand",
                tint = PftColors.Muted,
                modifier = Modifier.size(16.dp),
            )
        }
        if (open) {
            Column(Modifier.padding(start = 10.dp, end = 10.dp, bottom = 10.dp)) {
                Text(
                    section.markdown,
                    style = MaterialTheme.typography.bodySmall.copy(lineHeight = 18.sp),
                    color = PftColors.Muted,
                )
                Spacer(Modifier.height(6.dp))
                TextButton(
                    onClick = onInsert,
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                ) {
                    Text("Insert into reply", fontSize = 11.sp)
                }
            }
        }
    }
}

// ---- Assist ---------------------------------------------------------------

private fun accountsOf(snapshot: JsonObject?): List<Pair<String, String>> =
    snapshot?.entriesOf("accounts")?.mapNotNull { account ->
        val id = account.str("id") ?: return@mapNotNull null
        val display = account.str("displayId") ?: id
        id to display
    } ?: emptyList()

@Composable
private fun AssistTab(
    state: DeskUiState,
    viewModel: DeskViewModel,
    onFileAppeal: (List<Pair<String, String>>) -> Unit,
    onResendPassword: () -> Unit,
    onSetReminder: () -> Unit,
    onResolveEscalation: () -> Unit,
    onEscalateSenior: () -> Unit,
) {
    val accounts = remember(state.agentSnapshot) { accountsOf(state.agentSnapshot) }
    val hasEscalation = state.agentSnapshot?.obj("escalation") != null

    Column(
        Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp),
    ) {
        state.agentActionResult?.let { result ->
            Text(
                result.message,
                style = MaterialTheme.typography.bodySmall,
                color = if (result.ok) PftColors.Up else PftColors.Danger,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp)
                    .panel(
                        fill = (if (result.ok) PftColors.Up else PftColors.Danger).copy(alpha = 0.08f),
                        border = (if (result.ok) PftColors.Up else PftColors.Danger).copy(alpha = 0.3f),
                    )
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
        }

        LazyColumn(
            Modifier.weight(1f),
            contentPadding = PaddingValues(vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (state.agentTurns.isEmpty()) {
                item {
                    Text(
                        "Ask the agent about this ticket. It sees the snapshot and active incidents.",
                        style = MaterialTheme.typography.bodySmall,
                        color = PftColors.Muted,
                        modifier = Modifier.padding(vertical = 16.dp),
                    )
                }
            }
            items(state.agentTurns) { turn ->
                val user = turn.role == "user"
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = if (user) Arrangement.End else Arrangement.Start,
                ) {
                    Text(
                        turn.content,
                        style = MaterialTheme.typography.bodySmall.copy(lineHeight = 18.sp),
                        color = PftColors.Foreground,
                        modifier = Modifier
                            .fillMaxWidth(0.9f)
                            .panel(
                                shape = PftColors.let { PftShapes.Tile },
                                fill = if (user) PftColors.Primary.copy(alpha = 0.12f) else PftColors.Surface,
                                border = if (user) PftColors.Primary.copy(alpha = 0.3f) else PftColors.Border,
                            )
                            .padding(10.dp),
                    )
                }
            }
            if (state.agentSending) {
                item {
                    Text("Thinking…", style = MaterialTheme.typography.bodySmall, color = PftColors.Muted)
                }
            }
        }

        Row(
            Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Chip(
                text = "File appeal",
                color = PftColors.Primary,
                onClick = { onFileAppeal(accounts) },
            )
            Chip(
                text = "Resend password email",
                color = PftColors.Primary,
                onClick = onResendPassword,
            )
            Chip(
                text = "Set reminder",
                color = PftColors.Primary,
                onClick = onSetReminder,
            )
            if (hasEscalation) {
                Chip(text = "Resolve escalation", color = PftColors.Up, onClick = onResolveEscalation)
            } else {
                Chip(text = "Escalate to senior", color = PftColors.Amber, onClick = onEscalateSenior)
            }
        }

        if (state.agentChatError != null) {
            Text(
                state.agentChatError,
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Danger,
                modifier = Modifier.padding(vertical = 4.dp),
            )
        }

        Row(
            Modifier
                .fillMaxWidth()
                .padding(top = 4.dp, bottom = 8.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            PftTextField(
                value = state.agentDraft,
                onValueChange = viewModel::setAgentDraft,
                modifier = Modifier.weight(1f),
                placeholder = "Ask the agent…",
                singleLine = false,
                minLines = 2,
                maxLines = 4,
                enabled = !state.agentSending,
            )
            Spacer(Modifier.width(6.dp))
            Button(
                onClick = viewModel::sendAssist,
                enabled = !state.agentSending && state.agentDraft.trim().isNotEmpty(),
                shape = PftShapes.Field,
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                modifier = Modifier.height(44.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = PftColors.Primary,
                    contentColor = PftColors.OnPrimary,
                    disabledContainerColor = PftColors.SurfaceHigh,
                    disabledContentColor = PftColors.Dim,
                ),
            ) {
                Icon(Icons.Filled.Send, contentDescription = "Send", modifier = Modifier.size(16.dp))
            }
        }
    }
}

// ---- History --------------------------------------------------------------

@Composable
private fun HistoryTab(state: DeskUiState) {
    val escalation = state.agentSnapshot?.obj("escalation")
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        if (state.agentReminders.isEmpty() && escalation == null) {
            Text(
                "No reminders or escalations on this ticket yet.",
                style = MaterialTheme.typography.bodySmall,
                color = PftColors.Muted,
                modifier = Modifier.padding(vertical = 16.dp),
            )
        }
        state.agentReminders.forEach { reminder ->
            Column(
                Modifier
                    .fillMaxWidth()
                    .panel(fill = PftColors.Surface, border = PftColors.Border)
                    .padding(10.dp),
            ) {
                Eyebrow("REMINDER · ${formatDate(reminder.remindAt)}", PftColors.Muted)
                if (!reminder.note.isNullOrBlank()) {
                    Spacer(Modifier.height(3.dp))
                    Text(reminder.note, style = MaterialTheme.typography.bodySmall, color = PftColors.Foreground)
                }
            }
        }
        if (escalation != null) {
            EscalationInfoCard(escalation)
        }
    }
}

// ---- Action dialogs -------------------------------------------------------

@Composable
private fun AgentActionDialogHost(dialog: AgentActionDialog, viewModel: DeskViewModel, onClose: () -> Unit) {
    when (dialog) {
        AgentActionDialog.ResendPassword -> ConfirmDialog(
            title = "Resend password email",
            body = "Send the terminal credentials email to this trader again?",
            confirmLabel = "Send email",
            onConfirm = {
                viewModel.runAgentAction("resend_password_email", emptyMap())
                onClose()
            },
            onClose = onClose,
        )

        AgentActionDialog.ResolveEscalation -> ConfirmDialog(
            title = "Mark escalation resolved",
            body = "Close the active escalation on this ticket?",
            confirmLabel = "Resolve",
            onConfirm = {
                viewModel.runAgentAction("resolve_escalation", emptyMap())
                onClose()
            },
            onClose = onClose,
        )

        is AgentActionDialog.FileAppeal -> FileAppealDialog(dialog.accounts, viewModel, onClose)

        is AgentActionDialog.SetReminder -> SetReminderDialog(dialog.initialAt, viewModel, onClose)

        AgentActionDialog.EscalateSenior -> EscalateSeniorDialog(viewModel, onClose)
    }
}

@Composable
private fun ConfirmDialog(
    title: String,
    body: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onClose: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onClose,
        containerColor = PftColors.Surface,
        title = { Text(title, color = PftColors.Foreground, style = MaterialTheme.typography.titleMedium) },
        text = { Text(body, color = PftColors.Muted, style = MaterialTheme.typography.bodySmall) },
        confirmButton = { TextButton(onClick = onConfirm) { Text(confirmLabel) } },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
}

@Composable
private fun FileAppealDialog(accounts: List<Pair<String, String>>, viewModel: DeskViewModel, onClose: () -> Unit) {
    var accountId by remember { mutableStateOf(accounts.firstOrNull()?.first.orEmpty()) }
    var summary by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onClose,
        containerColor = PftColors.Surface,
        title = { Text("File appeal", color = PftColors.Foreground, style = MaterialTheme.typography.titleMedium) },
        text = {
            Column {
                Text("Account", style = MaterialTheme.typography.bodySmall, color = PftColors.Muted)
                Spacer(Modifier.height(6.dp))
                if (accounts.isEmpty()) {
                    Text("No accounts on this ticket's snapshot.", style = MaterialTheme.typography.bodySmall, color = PftColors.Amber)
                } else {
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        accounts.forEach { (id, display) ->
                            Chip(text = display, color = PftColors.Primary, selected = accountId == id, onClick = { accountId = id })
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                PftTextField(
                    value = summary,
                    onValueChange = { summary = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = "Appeal summary (min 20 chars)",
                    singleLine = false,
                    minLines = 3,
                    maxLines = 5,
                )
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    viewModel.runAgentAction(
                        "file_appeal",
                        mapOf(
                            "accountId" to JsonPrimitive(accountId),
                            "summary" to JsonPrimitive(summary.trim()),
                        ),
                    )
                    onClose()
                },
                enabled = accountId.isNotBlank() && summary.trim().length >= 20,
            ) { Text("Confirm") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
}

@Composable
private fun EscalateSeniorDialog(viewModel: DeskViewModel, onClose: () -> Unit) {
    var action by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onClose,
        containerColor = PftColors.Surface,
        title = { Text("Escalate to senior tier", color = PftColors.Foreground, style = MaterialTheme.typography.titleMedium) },
        text = {
            Column {
                Text("Requested action", style = MaterialTheme.typography.bodySmall, color = PftColors.Muted)
                Spacer(Modifier.height(6.dp))
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    ESCALATION_ACTIONS.forEach { (value, label) ->
                        Chip(text = label, color = PftColors.Amber, selected = action == value, onClick = { action = value })
                    }
                }
                Spacer(Modifier.height(10.dp))
                PftTextField(
                    value = reason,
                    onValueChange = { reason = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = "Escalation reason (min 10 chars)",
                    singleLine = false,
                    minLines = 3,
                    maxLines = 5,
                )
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    viewModel.runAgentAction(
                        "escalate_senior",
                        mapOf(
                            "requestedAction" to JsonPrimitive(action),
                            "reason" to JsonPrimitive(reason.trim()),
                        ),
                    )
                    onClose()
                },
                enabled = action.isNotBlank() && reason.trim().length >= 10,
            ) { Text("Confirm") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
}

private fun isoUtc(millis: Long): String {
    val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
    format.timeZone = TimeZone.getTimeZone("UTC")
    return format.format(Date(millis))
}

@Composable
private fun SetReminderDialog(initialAt: Long, viewModel: DeskViewModel, onClose: () -> Unit) {
    val context = LocalContext.current
    var millis by remember { mutableLongStateOf(initialAt) }
    var note by remember { mutableStateOf("") }
    val calendar = remember(millis) {
        Calendar.getInstance().apply { timeInMillis = millis }
    }
    val dateLabel = remember(millis) {
        SimpleDateFormat("dd MMM yyyy", Locale.UK).format(Date(millis))
    }
    val timeLabel = remember(millis) {
        SimpleDateFormat("HH:mm", Locale.UK).format(Date(millis))
    }
    AlertDialog(
        onDismissRequest = onClose,
        containerColor = PftColors.Surface,
        title = { Text("Set reminder", color = PftColors.Foreground, style = MaterialTheme.typography.titleMedium) },
        text = {
            Column {
                Text("Remind at", style = MaterialTheme.typography.bodySmall, color = PftColors.Muted)
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = {
                        DatePickerDialog(
                            context,
                            { _, year, month, day ->
                                val next = Calendar.getInstance().apply {
                                    timeInMillis = millis
                                    set(Calendar.YEAR, year)
                                    set(Calendar.MONTH, month)
                                    set(Calendar.DAY_OF_MONTH, day)
                                }
                                millis = next.timeInMillis
                            },
                            calendar.get(Calendar.YEAR),
                            calendar.get(Calendar.MONTH),
                            calendar.get(Calendar.DAY_OF_MONTH),
                        ).show()
                    }) { Text(dateLabel) }
                    TextButton(onClick = {
                        TimePickerDialog(
                            context,
                            { _, hour, minute ->
                                val next = Calendar.getInstance().apply {
                                    timeInMillis = millis
                                    set(Calendar.HOUR_OF_DAY, hour)
                                    set(Calendar.MINUTE, minute)
                                    set(Calendar.SECOND, 0)
                                }
                                millis = next.timeInMillis
                            },
                            calendar.get(Calendar.HOUR_OF_DAY),
                            calendar.get(Calendar.MINUTE),
                            true,
                        ).show()
                    }) { Text(timeLabel) }
                }
                Spacer(Modifier.height(8.dp))
                PftTextField(
                    value = note,
                    onValueChange = { note = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = "Note (optional)",
                )
            }
        },
        confirmButton = {
            TextButton(onClick = {
                viewModel.runAgentAction(
                    "set_reminder",
                    mapOf(
                        "remindAt" to JsonPrimitive(isoUtc(millis)),
                        "note" to JsonPrimitive(note.trim()),
                    ),
                )
                onClose()
            }) { Text("Confirm") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
}
