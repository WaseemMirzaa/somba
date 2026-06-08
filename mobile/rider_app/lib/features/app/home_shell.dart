import 'package:flutter/material.dart';
import '../../core/theme/tokens.dart';
import '../../core/stores/session_store.dart';
import '../tasks/screens/tasks_screen.dart';
import '../availability/screens/availability_screen.dart';
import '../cod/screens/cod_summary_screen.dart';
import '../auth/screens/login_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  static const _screens = [
    TasksScreen(),
    AvailabilityScreen(),
    CodSummaryScreen(),
  ];

  void _signOut() {
    SessionProvider.of(context).signOut();
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionProvider.of(context);
    final isOnline = session.isOnline;

    return Scaffold(
      body: IndexedStack(
        index: _index,
        children: _screens,
      ),
      bottomNavigationBar: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Online indicator strip
          AnimatedContainer(
            duration: SombaTokens.motionFast,
            height: 3,
            color: isOnline ? SombaTokens.colorSuccess : SombaTokens.colorDanger,
          ),
          NavigationBar(
            selectedIndex: _index,
            onDestinationSelected: (i) => setState(() => _index = i),
            backgroundColor: SombaTokens.colorSurface,
            indicatorColor: SombaTokens.colorPrimarySoft,
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.checklist_outlined),
                selectedIcon:
                    Icon(Icons.checklist, color: SombaTokens.colorPrimary),
                label: 'Tasks',
              ),
              NavigationDestination(
                icon: Icon(Icons.wifi_outlined),
                selectedIcon: Icon(Icons.wifi, color: SombaTokens.colorPrimary),
                label: 'Status',
              ),
              NavigationDestination(
                icon: Icon(Icons.attach_money_outlined),
                selectedIcon:
                    Icon(Icons.attach_money, color: SombaTokens.colorPrimary),
                label: 'COD',
              ),
            ],
          ),
        ],
      ),
      // Drawer for sign out
      endDrawer: Drawer(
        child: SafeArea(
          child: Column(
            children: [
              DrawerHeader(
                decoration: const BoxDecoration(color: SombaTokens.colorBgInverse),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const CircleAvatar(
                      radius: 28,
                      backgroundColor: SombaTokens.colorAccent,
                      child: Icon(Icons.person, color: SombaTokens.colorOnAccent, size: 32),
                    ),
                    const SizedBox(height: SombaTokens.space3),
                    Text(
                      'Rider',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            color: SombaTokens.colorOnPrimary,
                          ),
                    ),
                    Row(
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: isOnline
                                ? SombaTokens.colorSuccess
                                : SombaTokens.colorDanger,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          isOnline ? 'Online' : 'Offline',
                          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                                color: SombaTokens.colorMuted,
                              ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const Spacer(),
              ListTile(
                leading: const Icon(Icons.logout, color: SombaTokens.colorDanger),
                title: const Text(
                  'Sign Out',
                  style: TextStyle(color: SombaTokens.colorDanger),
                ),
                onTap: _signOut,
              ),
              const SizedBox(height: SombaTokens.space4),
            ],
          ),
        ),
      ),
    );
  }
}
