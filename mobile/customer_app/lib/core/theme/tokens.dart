import 'package:flutter/material.dart';

/// Somba&Teka — "Malachite & Copper" design tokens
/// Canonical Dart constants mirroring packages/ui-web/src/tokens.css.
/// Architecture §9, amendment A2 — values are final.
/// No raw Color(0x...) or hard-coded doubles in feature code; always use SombaTokens.*.

// ignore_for_file: constant_identifier_names

class SombaTokens {
  SombaTokens._(); // non-instantiable

  // ================================================================
  // COLOURS — brand & neutrals (arch §9.3)
  // ARGB hex: 0xFF + RGB hex from token table
  // ================================================================

  /// Malachite — brand, headers, primary surfaces-on-dark
  static const Color colorPrimary = Color(0xFF0B5C45);

  /// Primary hover/pressed
  static const Color colorPrimaryHover = Color(0xFF094B38);

  /// Primary tint — selected rows, info banners, chips bg
  static const Color colorPrimarySoft = Color(0xFFE4F0EB);

  /// Copper — CTAs, prices, links, active nav
  static const Color colorAccent = Color(0xFFB5651D);

  /// Copper hover/pressed
  static const Color colorAccentHover = Color(0xFF964F12);

  /// Copper tint — price-tag bg, promo highlight
  static const Color colorAccentSoft = Color(0xFFF7E9DA);

  /// Primary text
  static const Color colorInk = Color(0xFF16201C);

  /// Secondary text
  static const Color colorInk2 = Color(0xFF3D4B45);

  /// Tertiary text, placeholders, disabled label
  static const Color colorMuted = Color(0xFF6B7B73);

  /// Borders, dividers, table gridlines
  static const Color colorLine = Color(0xFFE3E8E5);

  /// Cards, inputs, sheets
  static const Color colorSurface = Color(0xFFFFFFFF);

  /// App background (warm-neutral, never pure white)
  static const Color colorBg = Color(0xFFF6F8F7);

  /// Dark headers (Rider map header, splash)
  static const Color colorBgInverse = Color(0xFF0B1714);

  /// Text/icon on colorPrimary
  static const Color colorOnPrimary = Color(0xFFFFFFFF);

  /// Text/icon on colorAccent
  static const Color colorOnAccent = Color(0xFFFFFFFF);

  // ================================================================
  // COLOURS — semantic / status (arch §9.3)
  // ================================================================

  /// Delivered, paid, reconciled, approved
  static const Color colorSuccess = Color(0xFF1E8E5A);

  /// Success chip bg
  static const Color colorSuccessSoft = Color(0xFFE3F2EA);

  /// On-hold, awaiting action, pending
  static const Color colorWarning = Color(0xFFC8881A);

  /// Warning chip bg
  static const Color colorWarningSoft = Color(0xFFFBF0DA);

  /// Failed, cancelled, rejected, refunded
  static const Color colorDanger = Color(0xFFC2401C);

  /// Danger chip bg
  static const Color colorDangerSoft = Color(0xFFF8E4DC);

  /// In-transit, informational
  static const Color colorInfo = Color(0xFF1F6F8B);

  /// Info chip bg
  static const Color colorInfoSoft = Color(0xFFE1EFF3);

  /// Draft, archived, closed
  static const Color colorNeutral = Color(0xFF6B7B73);

  /// Neutral chip bg
  static const Color colorNeutralSoft = Color(0xFFEEF1EF);

  // ================================================================
  // SPACING — 4-pt scale (arch §9.4), in logical pixels
  // ================================================================
  static const double space0 = 0;
  static const double space1 = 4;
  static const double space2 = 8;
  static const double space3 = 12;
  static const double space4 = 16;
  static const double space5 = 20;
  static const double space6 = 24;
  static const double space8 = 32;
  static const double space10 = 40;
  static const double space12 = 48;
  static const double space16 = 64;

  // ================================================================
  // BORDER RADIUS (arch §9.4)
  // ================================================================
  static const double radiusSm = 6;
  static const double radiusMd = 10;
  static const double radiusLg = 16;
  static const double radiusXl = 24;
  static const double radiusPill = 999;

  // ================================================================
  // TYPOGRAPHY — font family names (match pubspec.yaml declarations)
  // ================================================================

  /// Bricolage Grotesque — display, wordmark, headings
  static const String fontDisplay = 'BricolageGrotesque';

  /// Hanken Grotesk — body, UI, data
  static const String fontBody = 'HankenGrotesk';

  // ================================================================
  // MOTION — durations in milliseconds (arch §9.4)
  // ================================================================
  static const Duration motionFast = Duration(milliseconds: 120);
  static const Duration motionBase = Duration(milliseconds: 200);
  static const Duration motionSlow = Duration(milliseconds: 320);

  // ================================================================
  // THEME BUILDER
  // ================================================================

  /// Returns the canonical Material 3 ThemeData for light mode.
  /// All apps import this single builder — no raw colours elsewhere.
  static ThemeData light() {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: colorPrimary,
      primary: colorPrimary,
      onPrimary: colorOnPrimary,
      secondary: colorAccent,
      onSecondary: colorOnAccent,
      surface: colorSurface,
      onSurface: colorInk,
      error: colorDanger,
      onError: colorOnPrimary,
      brightness: Brightness.light,
    );

    const baseTextTheme = TextTheme(
      // Display / hero — Bricolage Grotesque
      displayLarge: TextStyle(fontFamily: fontDisplay, fontWeight: FontWeight.w800),
      displayMedium: TextStyle(fontFamily: fontDisplay, fontWeight: FontWeight.w700),
      displaySmall: TextStyle(fontFamily: fontDisplay, fontWeight: FontWeight.w600),
      headlineLarge: TextStyle(fontFamily: fontDisplay, fontWeight: FontWeight.w700),
      headlineMedium: TextStyle(fontFamily: fontDisplay, fontWeight: FontWeight.w600),
      headlineSmall: TextStyle(fontFamily: fontDisplay, fontWeight: FontWeight.w600),

      // Title / label / body — Hanken Grotesk
      titleLarge: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w600),
      titleMedium: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w500),
      titleSmall: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w500),
      bodyLarge: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w400),
      bodyMedium: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w400),
      bodySmall: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w400),
      labelLarge: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w500),
      labelMedium: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w500),
      labelSmall: TextStyle(fontFamily: fontBody, fontWeight: FontWeight.w400),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      textTheme: baseTextTheme,
      scaffoldBackgroundColor: colorBg,
      dividerColor: colorLine,
      cardTheme: CardThemeData(
        color: colorSurface,
        shadowColor: const Color(0x0F0B1714), // --shadow-sm base
        elevation: 2,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radiusLg),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        fillColor: colorSurface,
        filled: true,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: colorLine),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: colorLine),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusMd),
          borderSide: const BorderSide(color: colorAccent, width: 2),
        ),
        hintStyle: const TextStyle(color: colorMuted, fontFamily: fontBody),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: colorAccent,
          foregroundColor: colorOnAccent,
          textStyle: const TextStyle(
            fontFamily: fontBody,
            fontWeight: FontWeight.w500,
          ),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radiusMd),
          ),
          minimumSize: const Size(0, 48), // minimum tap target (mobile: 48×48)
        ),
      ),
    );
  }
}
