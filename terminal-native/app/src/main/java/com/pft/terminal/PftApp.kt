package com.pft.terminal

import android.app.Application
import com.pft.terminal.data.AppGraph

class PftApp : Application() {
    lateinit var graph: AppGraph
        private set

    override fun onCreate() {
        super.onCreate()
        graph = AppGraph(this)
    }
}
