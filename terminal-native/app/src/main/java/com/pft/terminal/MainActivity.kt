package com.pft.terminal

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.pft.terminal.ui.AppRoot
import com.pft.terminal.ui.theme.PftTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Edge-to-edge: the window is no longer resized when the keyboard opens,
        // so the floating tab bar stays anchored to the screen bottom (behind the
        // keyboard) instead of jumping up and covering the form. Screens with
        // text fields make room for the keyboard themselves with imePadding().
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        val graph = (application as PftApp).graph
        setContent {
            PftTheme {
                AppRoot(graph.repository)
            }
        }
    }
}
