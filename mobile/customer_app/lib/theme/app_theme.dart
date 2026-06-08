import 'package:flutter/material.dart';
import '../core/theme/tokens.dart';

/// App-level theme builder wrapping SombaTokens.
/// Provides Malachite & Copper theme using design tokens.
class AppTheme {
  AppTheme._();

  static ThemeData light() {
    return SombaTokens.light();
  }
}
