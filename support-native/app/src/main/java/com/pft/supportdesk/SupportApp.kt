package com.pft.supportdesk

import android.app.Application
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.pft.supportdesk.data.AppGraph
import com.pft.supportdesk.data.alerts.DeskNotifications
import com.pft.supportdesk.data.work.NewTicketWorker
import java.util.concurrent.TimeUnit

class SupportApp : Application() {
    lateinit var graph: AppGraph
        private set

    override fun onCreate() {
        super.onCreate()
        graph = AppGraph(this)
        DeskNotifications.ensureChannel(this)

        // Background new-ticket check. 15 minutes is WorkManager's floor; the
        // in-app poller covers the desk being open.
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val request = PeriodicWorkRequestBuilder<NewTicketWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "support-new-ticket-check",
            ExistingPeriodicWorkPolicy.KEEP,
            request,
        )
    }
}
