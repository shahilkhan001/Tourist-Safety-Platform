package com.shahilkhan001.touristsafety.ui.tourist

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.shahilkhan001.touristsafety.R
import com.shahilkhan001.touristsafety.core.account.AccountView
import kotlinx.coroutines.launch

private val ShellCanvas = Color(0xFFF2F5F8)
private val ShellSurface = Color(0xFFFFFFFF)
private val ShellSurfaceMuted = Color(0xFFF8FAFC)
private val ShellNavy = Color(0xFF10233B)
private val ShellInk = Color(0xFF182434)
private val ShellMuted = Color(0xFF647181)
private val ShellBorder = Color(0xFFDDE4EA)
private val ShellIndigo = Color(0xFF3F5FD7)
private val ShellIndigoSoft = Color(0xFFE9EDFF)
private val ShellMint = Color(0xFF167563)
private val ShellMintSoft = Color(0xFFE5F4EF)
private val ShellAmber = Color(0xFFA76400)

private enum class TouristDestination(
    val label: String,
    val supportingLabel: String,
    val iconRes: Int,
) {
    DASHBOARD(
        label = "Dashboard",
        supportingLabel = "Safety overview",
        iconRes = R.drawable.ic_dashboard,
    ),
    EMERGENCY_ACTIVITY(
        label = "Emergency activity",
        supportingLabel = "Incidents and status",
        iconRes = R.drawable.ic_history,
    ),
    EMERGENCY_CONTACTS(
        label = "Emergency contacts",
        supportingLabel = "Trusted people",
        iconRes = R.drawable.ic_contacts,
    ),
    PROFILE(
        label = "Profile",
        supportingLabel = "Personal details",
        iconRes = R.drawable.ic_person,
    ),
    ACCOUNT(
        label = "Account",
        supportingLabel = "Privacy and session",
        iconRes = R.drawable.ic_settings,
    ),
}

@Composable
fun TouristWorkspaceScreen(
    account: AccountView,
    accountUiState: TouristAccountUiState,
    isSigningOut: Boolean,
    onStartProfileEditing: () -> Unit,
    onProfileNameChanged: (String) -> Unit,
    onCancelProfileEditing: () -> Unit,
    onSaveProfile: () -> Unit,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier,
) {
    TouristWorkspaceSystemBars()

    var destinationName by
        rememberSaveable {
            mutableStateOf(
                TouristDestination.DASHBOARD.name
            )
        }

    val destination =
        TouristDestination.entries
            .firstOrNull {
                it.name == destinationName
            }
            ?: TouristDestination.DASHBOARD

    val drawerState =
        rememberDrawerState(
            initialValue = DrawerValue.Closed
        )

    val scope = rememberCoroutineScope()

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            TouristNavigationDrawer(
                account = account,
                state = accountUiState,
                selectedDestination =
                    destination,
                onDestinationSelected = {
                    destinationName = it.name
                    scope.launch {
                        drawerState.close()
                    }
                },
                onClose = {
                    scope.launch {
                        drawerState.close()
                    }
                },
            )
        },
        modifier =
            modifier
                .fillMaxSize()
                .background(ShellCanvas),
    ) {
        Scaffold(
            modifier =
                Modifier.fillMaxSize(),
            containerColor = ShellCanvas,
            contentWindowInsets =
                WindowInsets(0, 0, 0, 0),
            topBar = {
                TouristTopBar(
                    destination = destination,
                    onMenuClick = {
                        scope.launch {
                            drawerState.open()
                        }
                    },
                )
            },
        ) { innerPadding ->
            Box(
                modifier =
                    Modifier
                        .fillMaxSize()
                        .background(ShellCanvas)
                        .padding(innerPadding)
                        .navigationBarsPadding(),
            ) {
                when (destination) {
                    TouristDestination.DASHBOARD ->
                        TouristDashboardContent(
                            account = account,
                            accountUiState =
                                accountUiState,
                            onOpenProfile = {
                                destinationName =
                                    TouristDestination
                                        .PROFILE
                                        .name
                            },
                        )

                    TouristDestination
                        .EMERGENCY_ACTIVITY ->
                        DestinationPlaceholder(
                            eyebrow =
                                "EMERGENCY ACTIVITY",
                            title =
                                "Incident activity",
                            message =
                                "Your emergency incidents, status changes, and response history will live here as this Stage 13 slice is implemented.",
                        )

                    TouristDestination
                        .EMERGENCY_CONTACTS ->
                        DestinationPlaceholder(
                            eyebrow =
                                "EMERGENCY CONTACTS",
                            title =
                                "Trusted contacts",
                            message =
                                "Your saved emergency contacts will live here. The API and validation foundations are already connected; the native contact experience comes next.",
                        )

                    TouristDestination.PROFILE ->
                        TouristProfileContent(
                            account = account,
                            state = accountUiState,
                            onStartEditing =
                                onStartProfileEditing,
                            onNameChanged =
                                onProfileNameChanged,
                            onCancelEditing =
                                onCancelProfileEditing,
                            onSave = onSaveProfile,
                        )

                    TouristDestination.ACCOUNT ->
                        TouristAccountContent(
                            account = account,
                            isSigningOut =
                                isSigningOut,
                            onSignOut = onSignOut,
                        )
                }
            }
        }
    }
}

@Composable
private fun TouristTopBar(
    destination: TouristDestination,
    onMenuClick: () -> Unit,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),
        color = ShellSurface,
        shadowElevation = 1.dp,
    ) {
        Column {
            Row(
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .height(68.dp)
                        .padding(
                            horizontal = 14.dp
                        ),
                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                Surface(
                    modifier =
                        Modifier.size(44.dp),
                    shape =
                        RoundedCornerShape(14.dp),
                    color = ShellSurfaceMuted,
                ) {
                    IconButton(
                        onClick = onMenuClick,
                    ) {
                        Icon(
                            painter =
                                painterResource(
                                    R.drawable.ic_menu
                                ),
                            contentDescription =
                                "Open navigation",
                            tint = ShellNavy,
                        )
                    }
                }

                Column(
                    modifier =
                        Modifier
                            .weight(1f)
                            .padding(
                                horizontal = 14.dp
                            ),
                ) {
                    Text(
                        text = destination.label,
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        fontWeight =
                            FontWeight.Bold,
                        color = ShellNavy,
                        maxLines = 1,
                        overflow =
                            TextOverflow.Ellipsis,
                    )

                    Spacer(
                        modifier =
                            Modifier.height(1.dp)
                    )

                    Text(
                        text =
                            destination
                                .supportingLabel,
                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                        color = ShellMuted,
                        maxLines = 1,
                        overflow =
                            TextOverflow.Ellipsis,
                    )
                }

                Surface(
                    modifier =
                        Modifier.size(38.dp),
                    shape = CircleShape,
                    color = ShellIndigoSoft,
                ) {
                    Box(
                        contentAlignment =
                            Alignment.Center,
                    ) {
                        Text(
                            text = "TS",
                            style =
                                MaterialTheme
                                    .typography
                                    .labelLarge,
                            fontWeight =
                                FontWeight.Bold,
                            color = ShellIndigo,
                        )
                    }
                }
            }

            HorizontalDivider(
                color =
                    ShellBorder.copy(
                        alpha = 0.72f
                    ),
            )
        }
    }
}

@Composable
private fun TouristNavigationDrawer(
    account: AccountView,
    state: TouristAccountUiState,
    selectedDestination: TouristDestination,
    onDestinationSelected:
        (TouristDestination) -> Unit,
    onClose: () -> Unit,
) {
    val displayName =
        state.savedFullName
            .trim()
            .takeIf {
                it.isNotEmpty()
            }
            ?: account.profile?.fullName
                ?.trim()
                ?.takeIf {
                    it.isNotEmpty()
                }
            ?: "Tourist"

    val email =
        state.email
            ?: account.user.email
            ?: "Tourist account"

    val initials =
        identityInitials(displayName)

    ModalDrawerSheet(
        modifier =
            Modifier.fillMaxWidth(0.56f),
        drawerContainerColor =
            ShellSurface,
        drawerShape =
            RoundedCornerShape(
                topEnd = 28.dp,
                bottomEnd = 28.dp,
            ),
    ) {
        Column(
            modifier =
                Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .padding(
                        horizontal = 14.dp
                    ),
        ) {
            Spacer(
                modifier =
                    Modifier.height(14.dp)
            )

            Row(
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .padding(
                            horizontal = 8.dp
                        ),
                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                Surface(
                    modifier =
                        Modifier.size(46.dp),
                    shape =
                        RoundedCornerShape(15.dp),
                    color = ShellNavy,
                ) {
                    Box(
                        contentAlignment =
                            Alignment.Center,
                    ) {
                        Text(
                            text = "TS",
                            style =
                                MaterialTheme
                                    .typography
                                    .titleMedium,
                            fontWeight =
                                FontWeight.Bold,
                            color = Color.White,
                        )
                    }
                }

                Column(
                    modifier =
                        Modifier
                            .weight(1f)
                            .padding(
                                start = 12.dp
                            ),
                ) {
                    Text(
                        text = "Tourist Safety",
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        fontWeight =
                            FontWeight.Bold,
                        color = ShellNavy,
                    )

                    Text(
                        text =
                            "Travel safety workspace",
                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                        color = ShellMuted,
                        maxLines = 1,
                        overflow =
                            TextOverflow.Ellipsis,
                    )
                }

                IconButton(
                    onClick = onClose,
                ) {
                    Icon(
                        painter =
                            painterResource(
                                R.drawable.ic_close
                            ),
                        contentDescription =
                            "Close navigation",
                        tint = ShellMuted,
                    )
                }
            }

            Spacer(
                modifier =
                    Modifier.height(20.dp)
            )

            HorizontalDivider(
                color = ShellBorder
            )

            Spacer(
                modifier =
                    Modifier.height(18.dp)
            )

            Text(
                text = "NAVIGATE",
                modifier =
                    Modifier.padding(
                        horizontal = 12.dp
                    ),
                style =
                    MaterialTheme
                        .typography
                        .labelLarge,
                fontWeight =
                    FontWeight.SemiBold,
                color = ShellMuted,
            )

            Spacer(
                modifier =
                    Modifier.height(8.dp)
            )

            TouristDestination.entries
                .forEach { destination ->
                    NavigationDrawerItem(
                        icon = {
                            Icon(
                                painter =
                                    painterResource(
                                        destination.iconRes
                                    ),
                                contentDescription =
                                    null,
                            )
                        },
                        label = {
                            Text(
                                text =
                                    destination.label,
                                fontWeight =
                                    if (
                                        destination ==
                                        selectedDestination
                                    ) {
                                        FontWeight
                                            .SemiBold
                                    } else {
                                        FontWeight.Normal
                                    },
                            )
                        },
                        selected =
                            destination ==
                                selectedDestination,
                        onClick = {
                            onDestinationSelected(
                                destination
                            )
                        },
                        shape =
                            RoundedCornerShape(
                                16.dp
                            ),
                        colors =
                            NavigationDrawerItemDefaults
                                .colors(
                                    selectedContainerColor =
                                        ShellIndigoSoft,
                                    selectedIconColor =
                                        ShellIndigo,
                                    selectedTextColor =
                                        ShellNavy,
                                    unselectedIconColor =
                                        ShellMuted,
                                    unselectedTextColor =
                                        ShellInk,
                                ),
                    )

                    Spacer(
                        modifier =
                            Modifier.height(4.dp)
                    )
                }

            Spacer(
                modifier =
                    Modifier.weight(1f)
            )

            Surface(
                modifier =
                    Modifier.fillMaxWidth(),
                shape =
                    RoundedCornerShape(20.dp),
                color = ShellSurfaceMuted,
            ) {
                Row(
                    modifier =
                        Modifier.padding(14.dp),
                    verticalAlignment =
                        Alignment.CenterVertically,
                ) {
                    Surface(
                        modifier =
                            Modifier.size(42.dp),
                        shape = CircleShape,
                        color = ShellIndigoSoft,
                    ) {
                        Box(
                            contentAlignment =
                                Alignment.Center,
                        ) {
                            Text(
                                text = initials,
                                style =
                                    MaterialTheme
                                        .typography
                                        .labelLarge,
                                fontWeight =
                                    FontWeight.Bold,
                                color = ShellIndigo,
                            )
                        }
                    }

                    Column(
                        modifier =
                            Modifier
                                .weight(1f)
                                .padding(
                                    start = 12.dp
                                ),
                    ) {
                        Text(
                            text = displayName,
                            style =
                                MaterialTheme
                                    .typography
                                    .bodyMedium,
                            fontWeight =
                                FontWeight.SemiBold,
                            color = ShellInk,
                            maxLines = 1,
                            overflow =
                                TextOverflow.Ellipsis,
                        )

                        Text(
                            text = email,
                            style =
                                MaterialTheme
                                    .typography
                                    .bodySmall,
                            color = ShellMuted,
                            maxLines = 1,
                            overflow =
                                TextOverflow.Ellipsis,
                        )
                    }
                }
            }

            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            Text(
                text =
                    "Safety support and coordination",
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .padding(
                            bottom = 16.dp
                        ),
                style =
                    MaterialTheme
                        .typography
                        .bodySmall,
                color = ShellMuted,
                textAlign =
                    androidx.compose.ui.text.style.TextAlign.Center,
            )
        }
    }
}

@Composable
private fun TouristDashboardContent(
    account: AccountView,
    accountUiState: TouristAccountUiState,
    onOpenProfile: () -> Unit,
) {
    val displayName =
        accountUiState.savedFullName
            .trim()
            .takeIf { it.isNotEmpty() }
            ?: account.profile?.fullName
                ?.trim()
                ?.takeIf { it.isNotEmpty() }
            ?: "Tourist"

    Column(
        modifier =
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 18.dp),
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(26.dp),
            color = ShellNavy,
        ) {
            Column(modifier = Modifier.padding(20.dp)) {
                Text(
                    text = "TOURIST SAFETY",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF9BE5D5),
                )

                Spacer(modifier = Modifier.height(8.dp))

                Text(
                    text = "Hello, $displayName",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color.White,
                )

                Spacer(modifier = Modifier.height(6.dp))

                Text(
                    text = "Stay aware of emergencies, warnings, and your current area.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color.White.copy(alpha = 0.76f),
                )
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            color = Color(0xFFFFF0EE),
            border = BorderStroke(1.dp, Color(0xFFF4C9C4)),
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                Text(
                    text = "Need emergency help?",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = ShellNavy,
                )

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = "SOS and active incident actions will be available here.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = ShellMuted,
                )

                Spacer(modifier = Modifier.height(12.dp))

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    color = Color(0xFFB42318),
                ) {
                    Text(
                        text = "SOS  -  Emergency action",
                        modifier = Modifier.padding(vertical = 14.dp),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        Text(
            text = "What needs your attention",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = ShellNavy,
        )

        Spacer(modifier = Modifier.height(5.dp))

        Text(
            text = "Safety information is organized around the next action you may need.",
            style = MaterialTheme.typography.bodyMedium,
            color = ShellMuted,
        )

        Spacer(modifier = Modifier.height(12.dp))

        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            color = ShellSurface,
            border = BorderStroke(1.dp, ShellBorder),
        ) {
            Column {
                DashboardOverviewRow(
                    badge = "!",
                    badgeColor = Color(0xFFFFF2DD),
                    badgeContentColor = ShellAmber,
                    title = "Warnings & advisories",
                    detail = "Relevant safety updates will appear here.",
                )

                HorizontalDivider(
                    modifier = Modifier.padding(horizontal = 18.dp),
                    color = ShellBorder,
                )

                DashboardOverviewRow(
                    badge = "SOS",
                    badgeColor = Color(0xFFFFECEA),
                    badgeContentColor = Color(0xFFB42318),
                    title = "Emergency & incident status",
                    detail = "Active incident information will appear here.",
                )

                HorizontalDivider(
                    modifier = Modifier.padding(horizontal = 18.dp),
                    color = ShellBorder,
                )

                DashboardOverviewRow(
                    badge = "LOC",
                    badgeColor = ShellIndigoSoft,
                    badgeContentColor = ShellIndigo,
                    title = "Current area",
                    detail = "Location and nearby safety context will appear here.",
                )
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            color = ShellMintSoft,
        ) {
            Column(modifier = Modifier.padding(17.dp)) {
                Text(
                    text = "Safety workspace ready",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = ShellNavy,
                )

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = "Use the navigation menu for your profile, emergency contacts, account, and other safety tools.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = ShellMuted,
                )
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        Text(
            text = "Tourist Safety supports monitoring and coordination. It does not replace police, medical, fire, rescue, or other emergency authorities.",
            style = MaterialTheme.typography.bodySmall,
            color = ShellMuted,
        )

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun DashboardOverviewRow(
    badge: String,
    badgeColor: Color,
    badgeContentColor: Color,
    title: String,
    detail: String,
) {
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(
                    horizontal = 18.dp,
                    vertical = 16.dp,
                ),
        verticalAlignment =
            Alignment.CenterVertically,
    ) {
        Surface(
            modifier =
                Modifier.size(44.dp),
            shape =
                RoundedCornerShape(14.dp),
            color = badgeColor,
        ) {
            Box(
                contentAlignment =
                    Alignment.Center,
            ) {
                Text(
                    text = badge,
                    style =
                        MaterialTheme
                            .typography
                            .labelLarge,
                    fontWeight =
                        FontWeight.Bold,
                    color =
                        badgeContentColor,
                )
            }
        }

        Column(
            modifier =
                Modifier
                    .weight(1f)
                    .padding(
                        start = 14.dp
                    ),
        ) {
            Text(
                text = title,
                style =
                    MaterialTheme
                        .typography
                        .titleMedium,
                fontWeight =
                    FontWeight.SemiBold,
                color = ShellInk,
            )

            Spacer(
                modifier =
                    Modifier.height(3.dp)
            )

            Text(
                text = detail,
                style =
                    MaterialTheme
                        .typography
                        .bodySmall,
                color = ShellMuted,
            )
        }
    }
}

@Composable
private fun TouristProfileContent(
    account: AccountView,
    state: TouristAccountUiState,
    onStartEditing: () -> Unit,
    onNameChanged: (String) -> Unit,
    onCancelEditing: () -> Unit,
    onSave: () -> Unit,
) {
    val persistedName =
        state.savedFullName.trim()

    val identityLabel =
        persistedName
            .takeIf {
                it.isNotEmpty()
            }
            ?: "Name not set"

    val identitySource =
        persistedName
            .takeIf {
                it.isNotEmpty()
            }
            ?: state.email
                ?.substringBefore("@")
                ?.trim()
                ?.takeIf {
                    it.isNotEmpty()
                }
            ?: "Tourist"

    val hasUnsavedChanges =
        state.fullName.trim() !=
            state.savedFullName.trim()

    Column(
        modifier =
            Modifier
                .fillMaxSize()
                .verticalScroll(
                    rememberScrollState()
                )
                .padding(
                    horizontal = 18.dp,
                    vertical = 18.dp,
                ),
    ) {
        Row(
            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            Surface(
                modifier =
                    Modifier.size(54.dp),
                shape = CircleShape,
                color = ShellIndigoSoft,
            ) {
                Box(
                    contentAlignment =
                        Alignment.Center,
                ) {
                    Text(
                        text =
                            identityInitials(
                                identitySource
                            ),
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        fontWeight =
                            FontWeight.Bold,
                        color = ShellIndigo,
                    )
                }
            }

            Column(
                modifier =
                    Modifier.padding(
                        start = 14.dp
                    ),
            ) {
                Text(
                    text = identityLabel,
                    style =
                        MaterialTheme
                            .typography
                            .titleLarge,
                    color = ShellInk,
                )

                Text(
                    text =
                        state.email
                            ?: account.user.email
                            ?: "Email unavailable",
                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,
                    color = ShellMuted,
                )
            }
        }

        Spacer(
            modifier =
                Modifier.height(22.dp)
        )

        Surface(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .border(
                        width = 1.dp,
                        color = ShellBorder,
                        shape =
                            RoundedCornerShape(
                                20.dp
                            ),
                    ),
            shape =
                RoundedCornerShape(20.dp),
            color = ShellSurface,
        ) {
            Column(
                modifier =
                    Modifier.padding(18.dp),
            ) {
                Text(
                    text = "Personal details",
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                    color = ShellInk,
                )

                Spacer(
                    modifier =
                        Modifier.height(4.dp)
                )

                Text(
                    text =
                        "Your display name can be updated here. Sign-in email remains read-only.",
                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,
                    color = ShellMuted,
                )

                Spacer(
                    modifier =
                        Modifier.height(18.dp)
                )

                OutlinedTextField(
                    value = state.fullName,
                    onValueChange = { value ->
                        if (value.length <= 160) {
                            onNameChanged(value)
                        }
                    },
                    modifier =
                        Modifier.fillMaxWidth(),
                    label = {
                        Text("Full name")
                    },
                    readOnly =
                        !state.isEditingProfile,
                    enabled =
                        !state.isSavingProfile,
                    singleLine = true,
                    supportingText = {
                        Text(
                            "${state.fullName.length}/160"
                        )
                    },
                )

                Spacer(
                    modifier =
                        Modifier.height(12.dp)
                )

                OutlinedTextField(
                    value =
                        state.email
                            ?: account.user.email
                            ?: "",
                    onValueChange = {},
                    modifier =
                        Modifier.fillMaxWidth(),
                    label = {
                        Text("Email address")
                    },
                    readOnly = true,
                    enabled =
                        !state.isSavingProfile,
                    singleLine = true,
                )

                state.message?.let { message ->
                    Spacer(
                        modifier =
                            Modifier.height(14.dp)
                    )

                    ProfileMessage(
                        message = message,
                        kind =
                            state.messageKind,
                    )
                }

                Spacer(
                    modifier =
                        Modifier.height(18.dp)
                )

                if (state.isEditingProfile) {
                    Row(
                        modifier =
                            Modifier.fillMaxWidth(),
                        horizontalArrangement =
                            Arrangement.spacedBy(
                                10.dp
                            ),
                    ) {
                        OutlinedButton(
                            onClick =
                                onCancelEditing,
                            enabled =
                                !state.isSavingProfile,
                        ) {
                            Text("Cancel")
                        }

                        Button(
                            onClick = onSave,
                            enabled =
                                !state.isSavingProfile &&
                                    hasUnsavedChanges,
                        ) {
                            if (
                                state.isSavingProfile
                            ) {
                                CircularProgressIndicator(
                                    modifier =
                                        Modifier.size(
                                            18.dp
                                        ),
                                    strokeWidth =
                                        2.dp,
                                )
                            } else {
                                Text("Save")
                            }
                        }
                    }
                } else {
                    Button(
                        onClick =
                            onStartEditing,
                        modifier =
                            Modifier.fillMaxWidth(),
                    ) {
                        Text("Edit profile")
                    }
                }
            }
        }

        Spacer(
            modifier =
                Modifier.height(14.dp)
        )

        Surface(
            modifier =
                Modifier.fillMaxWidth(),
            shape =
                RoundedCornerShape(16.dp),
            color = ShellSurfaceMuted,
        ) {
            Row(
                modifier =
                    Modifier.padding(16.dp),
                horizontalArrangement =
                    Arrangement.SpaceBetween,
                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text = "Account role",
                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                        color = ShellMuted,
                    )

                    Text(
                        text = "Tourist",
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        color = ShellInk,
                    )
                }

                Text(
                    text = "ACTIVE",
                    style =
                        MaterialTheme
                            .typography
                            .labelLarge,
                    color = ShellMint,
                )
            }
        }
    }
}

@Composable
private fun TouristAccountContent(
    account: AccountView,
    isSigningOut: Boolean,
    onSignOut: () -> Unit,
) {
    Column(
        modifier =
            Modifier
                .fillMaxSize()
                .verticalScroll(
                    rememberScrollState()
                )
                .padding(
                    horizontal = 18.dp,
                    vertical = 18.dp,
                ),
    ) {
        Text(
            text = "Account & privacy",
            style =
                MaterialTheme
                    .typography
                    .headlineMedium,
            color = ShellNavy,
        )

        Spacer(
            modifier =
                Modifier.height(6.dp)
        )

        Text(
            text =
                "Session, privacy, device, and permanent account controls will be grouped here.",
            style =
                MaterialTheme
                    .typography
                    .bodyMedium,
            color = ShellMuted,
        )

        Spacer(
            modifier =
                Modifier.height(20.dp)
        )

        Surface(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .border(
                        width = 1.dp,
                        color = ShellBorder,
                        shape =
                            RoundedCornerShape(
                                20.dp
                            ),
                    ),
            shape =
                RoundedCornerShape(20.dp),
            color = ShellSurface,
        ) {
            Column(
                modifier =
                    Modifier.padding(18.dp),
            ) {
                Text(
                    text = "Signed in",
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                    color = ShellInk,
                )

                Spacer(
                    modifier =
                        Modifier.height(6.dp)
                )

                Text(
                    text =
                        account.user.email
                            ?: "Email unavailable",
                    style =
                        MaterialTheme
                            .typography
                            .bodyMedium,
                    color = ShellMuted,
                )

                Spacer(
                    modifier =
                        Modifier.height(18.dp)
                )

                OutlinedButton(
                    onClick = onSignOut,
                    modifier =
                        Modifier.fillMaxWidth(),
                    enabled = !isSigningOut,
                ) {
                    if (isSigningOut) {
                        CircularProgressIndicator(
                            modifier =
                                Modifier.size(
                                    18.dp
                                ),
                            strokeWidth = 2.dp,
                        )
                    } else {
                        Text("Sign out")
                    }
                }
            }
        }
    }
}

@Composable
private fun DestinationPlaceholder(
    eyebrow: String,
    title: String,
    message: String,
) {
    Column(
        modifier =
            Modifier
                .fillMaxSize()
                .padding(
                    horizontal = 18.dp,
                    vertical = 18.dp,
                ),
    ) {
        Text(
            text = eyebrow,
            style =
                MaterialTheme
                    .typography
                    .labelLarge,
            color = ShellIndigo,
        )

        Spacer(
            modifier =
                Modifier.height(6.dp)
        )

        Text(
            text = title,
            style =
                MaterialTheme
                    .typography
                    .headlineMedium,
            color = ShellNavy,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp)
        )

        Text(
            text = message,
            style =
                MaterialTheme
                    .typography
                    .bodyMedium,
            color = ShellMuted,
        )

        Spacer(
            modifier =
                Modifier.height(22.dp)
        )

        Surface(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .border(
                        width = 1.dp,
                        color = ShellBorder,
                        shape =
                            RoundedCornerShape(
                                20.dp
                            ),
                    ),
            shape =
                RoundedCornerShape(20.dp),
            color = ShellSurface,
        ) {
            Column(
                modifier =
                    Modifier.padding(20.dp),
            ) {
                Text(
                    text =
                        "Native screen container ready",
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                    color = ShellInk,
                )

                Spacer(
                    modifier =
                        Modifier.height(6.dp)
                )

                Text(
                    text =
                        "We will design and connect this destination as its functionality is implemented rather than styling everything at the end.",
                    style =
                        MaterialTheme
                            .typography
                            .bodyMedium,
                    color = ShellMuted,
                )
            }
        }
    }
}

@Composable
private fun ProfileMessage(
    message: String,
    kind: TouristAccountMessageKind,
) {
    val isError =
        kind ==
            TouristAccountMessageKind.ERROR

    Surface(
        modifier =
            Modifier.fillMaxWidth(),
        shape =
            RoundedCornerShape(14.dp),
        color =
            if (isError) {
                Color(0xFFFFE9E7)
            } else {
                ShellMintSoft
            },
    ) {
        Text(
            text = message,
            modifier =
                Modifier.padding(14.dp),
            style =
                MaterialTheme
                    .typography
                    .bodyMedium,
            color =
                if (isError) {
                    Color(0xFF9B1C17)
                } else {
                    ShellMint
                },
        )
    }
}

@Composable
private fun TouristWorkspaceSystemBars() {
    val context = LocalContext.current
    val view = LocalView.current

    if (view.isInEditMode) {
        return
    }

    DisposableEffect(
        context,
        view,
    ) {
        val activity =
            context.findActivity()

        val controller =
            activity
                ?.window
                ?.let { window ->
                    WindowCompat
                        .getInsetsController(
                            window,
                            view,
                        )
                }

        val previousLightStatus =
            controller
                ?.isAppearanceLightStatusBars

        val previousLightNavigation =
            controller
                ?.isAppearanceLightNavigationBars

        controller
            ?.isAppearanceLightStatusBars =
            true

        controller
            ?.isAppearanceLightNavigationBars =
            true

        onDispose {
            if (previousLightStatus != null) {
                controller
                    ?.isAppearanceLightStatusBars =
                    previousLightStatus
            }

            if (
                previousLightNavigation !=
                null
            ) {
                controller
                    ?.isAppearanceLightNavigationBars =
                    previousLightNavigation
            }
        }
    }
}

private tailrec fun Context.findActivity():
    Activity? =
    when (this) {
        is Activity -> this
        is ContextWrapper ->
            baseContext.findActivity()
        else -> null
    }

private fun identityInitials(
    source: String,
): String {
    val parts =
        source
            .trim()
            .split(Regex("\\s+"))
            .filter {
                it.isNotEmpty()
            }

    if (parts.isEmpty()) {
        return "TS"
    }

    return if (parts.size >= 2) {
        (
            parts.first().take(1) +
                parts.last().take(1)
        ).uppercase()
    } else {
        parts.first()
            .take(2)
            .uppercase()
    }
}
