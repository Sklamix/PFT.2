package com.pft.supportdesk.data.work

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.pft.supportdesk.SupportApp
import com.pft.supportdesk.core.parseIso
import com.pft.supportdesk.data.alerts.DeskNotifications
import com.pft.supportdesk.data.net.ApiException

/**
 * Background new-ticket check.
 *
 * WorkManager's minimum periodic interval is 15 minutes; the in-app poller
 * covers the case when the desk is open. The worker only notifies for tickets
 * that appeared since the previous check and were not already notified.
 */
class NewTicketWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val app = applicationContext as? SupportApp ?: return Result.success()
        val repository = app.graph.repository
        val store = app.graph.alertStore
        val now = System.currentTimeMillis()
        val last = store.lastCheckMs

        return try {
            val page = repository.listTickets("needs_reply", 1, 25, "")
            if (last == 0L) {
                // First run after install: remember the cursor, do not replay the backlog.
                store.lastCheckMs = now
                return Result.success()
            }
            val fresh = page.items.filter { ticket ->
                val created = parseIso(ticket.createdAt) ?: 0L
                created > last - 60_000L && !store.wasNotified(ticket.publicId)
            }
            if (fresh.isNotEmpty()) {
                if (DeskNotifications.canNotify(applicationContext)) {
                    fresh.take(3).forEach { DeskNotifications.notifyNewTicket(applicationContext, it) }
                }
                store.markNotified(fresh.map { it.publicId })
                if (store.soundOn) DeskNotifications.playChime(applicationContext)
            }
            store.lastCheckMs = now
            Result.success()
        } catch (error: ApiException) {
            if (error.status == 401) Result.success() else Result.retry()
        } catch (_: Exception) {
            Result.retry()
        }
    }
}
