package com.niss.cognifyai.ui.main

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.niss.cognifyai.data.AppInfo
import com.niss.cognifyai.data.HealthState
import com.niss.cognifyai.data.ThemeMode
import com.niss.cognifyai.data.UrlPolicy
import com.niss.cognifyai.ui.theme.StatusChecking
import com.niss.cognifyai.ui.theme.StatusOffline
import com.niss.cognifyai.ui.theme.StatusOnline

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsTab(
    uiState: MainUiState,
    onSaveServerUrl: (String) -> Result<String>,
    onCheckHealth: () -> Unit,
    onSelectTheme: (ThemeMode) -> Unit,
    onToggleExternalBrowser: (Boolean) -> Unit,
    onClearCache: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var urlInput by remember(uiState.serverUrl) { mutableStateOf(uiState.serverUrl) }
    var urlError by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Text(
                text = "Settings",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
        }

        item {
            OutlinedCard(
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(
                        text = "Studio Server URL",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "Point the app at your deployed Vercel/Railway HTTPS URL or a local dev server.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedTextField(
                        value = urlInput,
                        onValueChange = {
                            urlInput = it
                            urlError = null
                        },
                        label = { Text("Base URL") },
                        placeholder = { Text(UrlPolicy.DEFAULT_PRODUCTION_URL) },
                        isError = urlError != null,
                        supportingText = urlError?.let { msg -> { Text(msg) } },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        FilterChip(
                            selected = urlInput == UrlPolicy.DEFAULT_PRODUCTION_URL,
                            onClick = {
                                urlInput = UrlPolicy.DEFAULT_PRODUCTION_URL
                                urlError = null
                            },
                            label = { Text("Railway Live") },
                        )
                        FilterChip(
                            selected = urlInput == UrlPolicy.DEFAULT_EMULATOR_URL,
                            onClick = {
                                urlInput = UrlPolicy.DEFAULT_EMULATOR_URL
                                urlError = null
                            },
                            label = { Text("Emulator 10.0.2.2") },
                        )
                        FilterChip(
                            selected = urlInput == UrlPolicy.DEFAULT_LOCALHOST_URL,
                            onClick = {
                                urlInput = UrlPolicy.DEFAULT_LOCALHOST_URL
                                urlError = null
                            },
                            label = { Text("Localhost") },
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Button(
                            onClick = {
                                onSaveServerUrl(urlInput)
                                    .onSuccess { normalized ->
                                        urlInput = normalized
                                        urlError = null
                                    }
                                    .onFailure { err ->
                                        urlError = err.message ?: "Invalid URL"
                                    }
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Save")
                        }
                        OutlinedButton(
                            onClick = onCheckHealth,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Test Health")
                        }
                    }

                    val (statusText, statusColor) = when (val h = uiState.healthState) {
                        HealthState.Idle -> "Not checked yet" to MaterialTheme.colorScheme.onSurfaceVariant
                        HealthState.Checking -> "Checking /api/health…" to StatusChecking
                        is HealthState.Online -> "Connected · ${h.summary}" to StatusOnline
                        is HealthState.Offline -> "Offline · ${h.reason}" to StatusOffline
                    }
                    Text(
                        text = statusText,
                        style = MaterialTheme.typography.bodySmall,
                        color = statusColor,
                        fontWeight = FontWeight.Medium,
                    )
                }
            }
        }

        item {
            OutlinedCard(
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(
                        text = "Appearance",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        ThemeMode.entries.forEach { mode ->
                            FilterChip(
                                selected = uiState.themeMode == mode,
                                onClick = { onSelectTheme(mode) },
                                label = { Text(mode.label) },
                            )
                        }
                    }
                }
            }
        }

        item {
            OutlinedCard(
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(
                        text = "Browser & Storage",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Open external links in browser",
                                style = MaterialTheme.typography.bodyMedium,
                            )
                            Text(
                                text = "Keep third-party sites outside the studio WebView.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Switch(
                            checked = uiState.openExternalInBrowser,
                            onCheckedChange = onToggleExternalBrowser,
                        )
                    }
                    OutlinedButton(
                        onClick = onClearCache,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Clear WebView Cache")
                    }
                }
            }
        }

        item {
            OutlinedCard(
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = "About Cognify AI",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    val appVersion = AppInfo.versionName(LocalContext.current)
                    Text(
                        text = "Version $appVersion · Built by NISS",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        text = "Native Kotlin & Jetpack Compose Android companion with embedded offline Motion Lab & Rover Race plus full multi-agent studio WebView.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}
