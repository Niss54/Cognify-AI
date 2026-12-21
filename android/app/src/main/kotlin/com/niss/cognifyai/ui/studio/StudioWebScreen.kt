package com.niss.cognifyai.ui.studio

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.niss.cognifyai.R
import com.niss.cognifyai.StudioWeb
import com.niss.cognifyai.data.AppInfo
import com.niss.cognifyai.data.UrlPolicy

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun StudioWebScreen(
    destination: StudioWeb,
    openExternalInBrowser: Boolean,
    onBack: () -> Unit,
    onOpenOfflineMotionLab: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val appVersion = remember(context) { AppInfo.versionName(context) }
    val surfaceBgArgb = MaterialTheme.colorScheme.background.toArgb()
    val latestOpenExternal by rememberUpdatedState(openExternalInBrowser)
    val latestBaseUrl by rememberUpdatedState(destination.baseUrl)

    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var currentUrl by remember(destination.url) { mutableStateOf(destination.url) }
    var pageTitle by remember(destination.title) { mutableStateOf(destination.title) }
    var isLoading by remember(destination.url) { mutableStateOf(true) }
    var loadProgress by remember(destination.url) { mutableIntStateOf(0) }
    var canGoBack by remember(destination.url) { mutableStateOf(false) }
    var errorMessage by remember(destination.url) { mutableStateOf<String?>(null) }
    var menuExpanded by remember { mutableStateOf(false) }
    var pendingGoogleAuthUrl by remember { mutableStateOf<String?>(null) }

    var pendingFileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    var pendingAudioRequest by remember { mutableStateOf<PermissionRequest?>(null) }

    val fileChooserLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult(),
    ) { result ->
        val parsed = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        pendingFileCallback?.onReceiveValue(parsed)
        pendingFileCallback = null
    }

    val audioPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { granted ->
        val request = pendingAudioRequest
        pendingAudioRequest = null
        if (request != null) {
            if (granted) {
                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            } else {
                request.deny()
            }
        }
    }

    BackHandler(enabled = canGoBack) {
        webViewRef?.goBack()
    }

    DisposableEffect(Unit) {
        onDispose {
            runCatching { CookieManager.getInstance().flush() }
            pendingFileCallback?.onReceiveValue(null)
            pendingFileCallback = null
            pendingAudioRequest?.deny()
            pendingAudioRequest = null
            webViewRef?.apply {
                stopLoading()
                loadUrl("about:blank")
                destroy()
            }
            webViewRef = null
        }
    }

    val isAssetPage = UrlPolicy.isBundledAssetUrl(currentUrl) || destination.isOfflineAsset
    val canShareOrOpenExternal = !isAssetPage && UrlPolicy.isSafeWebNavigation(currentUrl)

    pendingGoogleAuthUrl?.let { authUrl ->
        AlertDialog(
            onDismissRequest = { pendingGoogleAuthUrl = null },
            title = { Text("Continue with Google") },
            text = {
                Text(
                    "Google sign-in requires your secure system browser. To stay inside the app while signing in, you can use Email or GitHub instead.",
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        pendingGoogleAuthUrl = null
                        openExternally(context, authUrl)
                    },
                ) {
                    Text("Open browser")
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingGoogleAuthUrl = null }) {
                    Text("Cancel")
                }
            },
        )
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            TopAppBar(
                navigationIcon = {
                    IconButton(
                        onClick = {
                            val wv = webViewRef
                            if (wv != null && wv.canGoBack()) {
                                wv.goBack()
                            } else {
                                onBack()
                            }
                        },
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_back),
                            contentDescription = "Back",
                        )
                    }
                },
                title = {
                    Column {
                        Text(
                            text = pageTitle,
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        // Show offline badge for bundled labs; keep online Studio clean (no browser URL bar).
                        if (isAssetPage) {
                            Text(
                                text = UrlPolicy.displayHost(currentUrl),
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                },
                actions = {
                    Box {
                        IconButton(onClick = { menuExpanded = true }) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_more_vert),
                                contentDescription = "More options",
                            )
                        }
                        DropdownMenu(
                            expanded = menuExpanded,
                            onDismissRequest = { menuExpanded = false },
                        ) {
                            DropdownMenuItem(
                                text = { Text("Reload") },
                                onClick = {
                                    menuExpanded = false
                                    errorMessage = null
                                    isLoading = true
                                    val wv = webViewRef
                                    if (wv != null) {
                                        if (wv.url.isNullOrBlank() || wv.url == "about:blank") {
                                            wv.loadUrl(destination.url)
                                        } else {
                                            wv.reload()
                                        }
                                    }
                                },
                            )
                            if (canShareOrOpenExternal) {
                                DropdownMenuItem(
                                    text = { Text("Share") },
                                    onClick = {
                                        menuExpanded = false
                                        val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                            type = "text/plain"
                                            putExtra(Intent.EXTRA_SUBJECT, pageTitle)
                                            putExtra(Intent.EXTRA_TEXT, currentUrl)
                                        }
                                        runCatching {
                                            context.startActivity(Intent.createChooser(shareIntent, "Share"))
                                        }
                                    },
                                )
                                DropdownMenuItem(
                                    text = { Text("Open in browser") },
                                    onClick = {
                                        menuExpanded = false
                                        openExternally(context, currentUrl)
                                    },
                                )
                            }
                            DropdownMenuItem(
                                text = { Text("Back to Home") },
                                onClick = {
                                    menuExpanded = false
                                    onBack()
                                },
                            )
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                ),
            )
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .imePadding(),
        ) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                update = { webView ->
                    webView.setBackgroundColor(surfaceBgArgb)
                },
                factory = { ctx ->
                    WebView(ctx).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT,
                        )
                        setBackgroundColor(surfaceBgArgb)
                        overScrollMode = View.OVER_SCROLL_NEVER
                        configureStudioWebView(this, destination.isOfflineAsset, appVersion)
                        CookieManager.getInstance().setAcceptCookie(true)
                        CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)

                        webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(
                                view: WebView?,
                                request: WebResourceRequest?,
                            ): Boolean {
                                val url = request?.url?.toString() ?: return true
                                if (!UrlPolicy.isSafeWebNavigation(url)) {
                                    return true
                                }
                                if (UrlPolicy.isBundledAssetUrl(url)) {
                                    return false
                                }
                                // Google blocks embedded Android WebViews (disallowed_useragent).
                                // Ask before leaving the app instead of silently jumping to the browser.
                                if (UrlPolicy.isGoogleOAuthStart(latestBaseUrl, url, request.method, request.isForMainFrame)) {
                                    pendingGoogleAuthUrl = url
                                    return true
                                }
                                // Keep same-origin Studio pages and GitHub OAuth inside the app.
                                if (UrlPolicy.isSameOrigin(latestBaseUrl, url) || UrlPolicy.isInAppAuthHost(url)) {
                                    return false
                                }
                                if (latestOpenExternal) {
                                    openExternally(ctx, url)
                                    return true
                                }
                                return false
                            }

                            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                                isLoading = true
                                errorMessage = null
                                if (!url.isNullOrBlank()) {
                                    currentUrl = url
                                }
                                canGoBack = view?.canGoBack() == true
                            }

                            override fun onPageFinished(view: WebView?, url: String?) {
                                isLoading = false
                                loadProgress = 100
                                if (!url.isNullOrBlank()) {
                                    currentUrl = url
                                }
                                canGoBack = view?.canGoBack() == true
                                runCatching { CookieManager.getInstance().flush() }
                            }

                            override fun onReceivedError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                error: WebResourceError?,
                            ) {
                                if (request?.isForMainFrame == true) {
                                    isLoading = false
                                    errorMessage = error?.description?.toString()?.takeIf { it.isNotBlank() }
                                        ?: "Unable to load page."
                                }
                            }

                            override fun onReceivedHttpError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                errorResponse: WebResourceResponse?,
                            ) {
                                val code = errorResponse?.statusCode ?: 0
                                // Let HTTP 404 render Cognify AI's custom FuzzyText 404 page directly.
                                if (request?.isForMainFrame == true && code >= 400 && code != 404) {
                                    isLoading = false
                                    errorMessage = "Server returned HTTP $code."
                                }
                            }

                            override fun onReceivedSslError(
                                view: WebView?,
                                handler: SslErrorHandler?,
                                error: SslError?,
                            ) {
                                // Never bypass TLS certificate errors.
                                handler?.cancel()
                                isLoading = false
                                errorMessage = "Secure connection (SSL) could not be verified."
                            }
                        }

                        webChromeClient = object : WebChromeClient() {
                            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                                loadProgress = newProgress
                                if (newProgress >= 100) {
                                    isLoading = false
                                }
                            }

                            override fun onReceivedTitle(view: WebView?, title: String?) {
                                if (
                                    !title.isNullOrBlank() &&
                                    !title.startsWith("http://", ignoreCase = true) &&
                                    !title.startsWith("https://", ignoreCase = true) &&
                                    !title.startsWith("file://", ignoreCase = true)
                                ) {
                                    pageTitle = title
                                }
                            }

                            override fun onPermissionRequest(request: PermissionRequest?) {
                                if (request == null) return
                                val wantsAudio = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                                if (!wantsAudio) {
                                    request.deny()
                                    return
                                }
                                val hasPermission = ContextCompat.checkSelfPermission(
                                    ctx,
                                    Manifest.permission.RECORD_AUDIO,
                                ) == PackageManager.PERMISSION_GRANTED
                                if (hasPermission) {
                                    request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                                } else {
                                    pendingAudioRequest?.deny()
                                    pendingAudioRequest = request
                                    audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                }
                            }

                            override fun onShowFileChooser(
                                webView: WebView?,
                                filePathCallback: ValueCallback<Array<Uri>>?,
                                fileChooserParams: FileChooserParams?,
                            ): Boolean {
                                pendingFileCallback?.onReceiveValue(null)
                                pendingFileCallback = filePathCallback
                                val chooserIntent = runCatching {
                                    fileChooserParams?.createIntent()
                                }.getOrNull() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                    addCategory(Intent.CATEGORY_OPENABLE)
                                    type = "*/*"
                                }
                                return runCatching {
                                    fileChooserLauncher.launch(chooserIntent)
                                    true
                                }.getOrElse {
                                    pendingFileCallback?.onReceiveValue(null)
                                    pendingFileCallback = null
                                    false
                                }
                            }
                        }

                        webViewRef = this
                        loadUrl(destination.url)
                    }
                },
            )

            if (isLoading && errorMessage == null) {
                if (loadProgress in 1..99) {
                    LinearProgressIndicator(
                        progress = { loadProgress / 100f },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.dp)
                            .align(Alignment.TopCenter),
                    )
                } else {
                    LinearProgressIndicator(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.dp)
                            .align(Alignment.TopCenter),
                    )
                }
            }

            errorMessage?.let { reason ->
                WebErrorOverlay(
                    host = UrlPolicy.displayHost(destination.url),
                    reason = reason,
                    showOfflineLabShortcut = !destination.isOfflineAsset,
                    onRetry = {
                        errorMessage = null
                        isLoading = true
                        webViewRef?.loadUrl(destination.url)
                    },
                    onOpenOfflineMotionLab = onOpenOfflineMotionLab,
                    onBack = onBack,
                )
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
private fun configureStudioWebView(
    webView: WebView,
    isOfflineAsset: Boolean,
    appVersion: String,
) {
    webView.settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        @Suppress("DEPRECATION")
        databaseEnabled = true
        cacheMode = WebSettings.LOAD_DEFAULT
        mediaPlaybackRequiresUserGesture = false
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        allowFileAccess = isOfflineAsset
        allowContentAccess = !isOfflineAsset
        @Suppress("DEPRECATION")
        allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        allowUniversalAccessFromFileURLs = false
        javaScriptCanOpenWindowsAutomatically = false
        setSupportMultipleWindows(false)
        loadWithOverviewMode = true
        useWideViewPort = true
        builtInZoomControls = false
        displayZoomControls = false
        setSupportZoom(false)
        userAgentString = "$userAgentString CognifyAIAndroid/$appVersion"
    }
}

private fun openExternally(context: Context, url: String) {
    if (!UrlPolicy.isSafeWebNavigation(url) || UrlPolicy.isBundledAssetUrl(url)) return
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
    runCatching { context.startActivity(intent) }
}

@Composable
private fun WebErrorOverlay(
    host: String,
    reason: String,
    showOfflineLabShortcut: Boolean,
    onRetry: () -> Unit,
    onOpenOfflineMotionLab: () -> Unit,
    onBack: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surfaceVariant,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Icon(
                    painter = painterResource(id = R.drawable.ic_wifi_off),
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(40.dp),
                )
                Text(
                    text = "Couldn't open Studio",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center,
                )
                Text(
                    text = "$host\n$reason",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
                Spacer(modifier = Modifier.height(4.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedButton(
                        onClick = onBack,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        Text("Back")
                    }
                    Button(
                        onClick = onRetry,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        Text("Retry")
                    }
                }
                if (showOfflineLabShortcut) {
                    OutlinedButton(
                        onClick = onOpenOfflineMotionLab,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Open Offline Motion Lab")
                    }
                }
            }
        }
    }
}
