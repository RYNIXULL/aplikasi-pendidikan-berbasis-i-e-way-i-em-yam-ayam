import 'package:flutter_secure_storage/flutter_secure_storage.dart';

abstract class TokenStorage {
  Future<String?> readAccessToken();
  Future<String?> readRefreshToken();
  Future<void> saveTokens({required String accessToken, required String refreshToken});
  Future<void> clearTokens();

  Future<String?> readApiBaseUrl();
  Future<void> saveApiBaseUrl(String url);

  Future<String?> readCachedUserJson();
  Future<void> saveCachedUserJson(String userJson);
}

class SecureTokenStorage implements TokenStorage {
  SecureTokenStorage([FlutterSecureStorage? storage])
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
            );

  static const _accessKey = 'edu_ai_access_token';
  static const _refreshKey = 'edu_ai_refresh_token';
  static const _apiUrlKey = 'edu_ai_api_base_url';
  static const _cachedUserKey = 'edu_ai_cached_user';

  final FlutterSecureStorage _storage;

  @override
  Future<String?> readAccessToken() => _storage.read(key: _accessKey);

  @override
  Future<String?> readRefreshToken() => _storage.read(key: _refreshKey);

  @override
  Future<void> saveTokens({required String accessToken, required String refreshToken}) async {
    await Future.wait([
      _storage.write(key: _accessKey, value: accessToken),
      _storage.write(key: _refreshKey, value: refreshToken),
    ]);
  }

  @override
  Future<void> clearTokens() async {
    await Future.wait([
      _storage.delete(key: _accessKey),
      _storage.delete(key: _refreshKey),
      _storage.delete(key: _cachedUserKey),
    ]);
  }

  @override
  Future<String?> readApiBaseUrl() => _storage.read(key: _apiUrlKey);

  @override
  Future<void> saveApiBaseUrl(String url) => _storage.write(key: _apiUrlKey, value: url);

  @override
  Future<String?> readCachedUserJson() => _storage.read(key: _cachedUserKey);

  @override
  Future<void> saveCachedUserJson(String userJson) =>
      _storage.write(key: _cachedUserKey, value: userJson);
}

class InMemoryTokenStorage implements TokenStorage {
  String? _access;
  String? _refresh;
  String? _apiUrl;
  String? _cachedUser;

  @override
  Future<String?> readAccessToken() async => _access;

  @override
  Future<String?> readRefreshToken() async => _refresh;

  @override
  Future<void> saveTokens({required String accessToken, required String refreshToken}) async {
    _access = accessToken;
    _refresh = refreshToken;
  }

  @override
  Future<void> clearTokens() async {
    _access = null;
    _refresh = null;
    _cachedUser = null;
  }

  @override
  Future<String?> readApiBaseUrl() async => _apiUrl;

  @override
  Future<void> saveApiBaseUrl(String url) async {
    _apiUrl = url;
  }

  @override
  Future<String?> readCachedUserJson() async => _cachedUser;

  @override
  Future<void> saveCachedUserJson(String userJson) async {
    _cachedUser = userJson;
  }
}
