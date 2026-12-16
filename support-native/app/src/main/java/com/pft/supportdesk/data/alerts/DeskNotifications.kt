package com.pft.supportdesk.data.alerts

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.pft.supportdesk.MainActivity
import com.pft.supportdesk.R
import com.pft.supportdesk.data.dto.Ticket

/**
 * Native new-ticket notifications.
 *
 * Web Push (the staff PWA channel) cannot reach a native app, so the app posts
 * local notifications from its own poller while open and from a 15-minute
 * WorkManager check in the background. Payloads carry the ticket subject and
 * trader name only — the same information the queue shows.
 */
object DeskNotifications {
    const val CHANNEL_ID = "new_tickets"
    const val EXTRA_TICKET = "ticketId"

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "New support tickets",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "Alerts when a trader opens a new support ticket"
            enableVibration(true)
        }
        manager.createNotificationChannel(channel)
    }

    fun canNotify(context: Context): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED
        }
        return NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    @SuppressLint("MissingPermission")
    fun notifyNewTicket(context: Context, ticket: Ticket) {
        if (!canNotify(context)) return
        ensureChannel(context)
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_TICKET, ticket.publicId)
        }
        val pending = PendingIntent.getActivity(
            context,
            ticket.publicId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val trader = ticket.trader.name?.takeIf { it.isNotBlank() } ?: ticket.trader.email
        val title = "New support ticket"
        val text = "$trader: ${ticket.subject}"
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()
        runCatching {
            NotificationManagerCompat.from(context).notify(ticket.publicId.hashCode(), notification)
        }
    }

    /** The desk's two-tone chime, best-effort. */
    fun playChime(context: Context) {
        runCatching {
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) ?: return
            RingtoneManager.getRingtone(context, uri)?.play()
        }
    }
}

/** Tracks whether any activity is in the foreground, so a visible desk gets a toast, not a tray notification. */
object AppVisibility {
    @Volatile
    var foreground: Boolean = false
}
