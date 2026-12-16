package com.pft.supportdesk

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.mutableStateOf
import com.pft.supportdesk.data.alerts.AppVisibility
import com.pft.supportdesk.data.alerts.DeskNotifications
import com.pft.supportdesk.ui.AppRoot
import com.pft.supportdesk.ui.theme.PftTheme

class MainActivity : ComponentActivity() {
    private val pendingTicket = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        pendingTicket.value = intent?.getStringExtra(DeskNotifications.EXTRA_TICKET)
        val graph = (application as SupportApp).graph
        setContent {
            PftTheme {
                AppRoot(
                    graph = graph,
                    pendingTicketId = pendingTicket.value,
                    onPendingTicketHandled = { pendingTicket.value = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        pendingTicket.value = intent.getStringExtra(DeskNotifications.EXTRA_TICKET)
    }

    override fun onResume() {
        super.onResume()
        AppVisibility.foreground = true
    }

    override fun onPause() {
        super.onPause()
        AppVisibility.foreground = false
    }
}
