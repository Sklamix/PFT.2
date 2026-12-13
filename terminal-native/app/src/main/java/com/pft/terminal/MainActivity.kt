package com.pft.terminal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.pft.terminal.ui.AppRoot
import com.pft.terminal.ui.theme.PftTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val graph = (application as PftApp).graph
        setContent {
            PftTheme {
                AppRoot(graph.repository)
            }
        }
    }
}
