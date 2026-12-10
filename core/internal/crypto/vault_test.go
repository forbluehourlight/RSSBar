package crypto

import "testing"

func TestVaultEncryptDecryptAndSign(t *testing.T) {
	v := NewVault("super-secret-master-key-12345")

	plain := []byte(`{"cookies":"session=abc123","proxy_url":"socks5://100.64.0.1:1080"}`)
	enc, err := v.Encrypt(plain)
	if err != nil {
		t.Fatalf("Encrypt failed: %v", err)
	}
	if enc == string(plain) {
		t.Fatalf("ciphertext should not equal plaintext")
	}

	dec, err := v.Decrypt(enc)
	if err != nil {
		t.Fatalf("Decrypt failed: %v", err)
	}
	if string(dec) != string(plain) {
		t.Fatalf("expected %q, got %q", plain, dec)
	}

	// Wrong key must reject ciphertext
	v2 := NewVault("different-secret-key")
	if _, err := v2.Decrypt(enc); err == nil {
		t.Fatalf("expected decryption error with wrong key")
	}

	// HMAC media signing
	payload := "https://cdn.example.com/img.png|https://example.com/post"
	sig := v.SignToken(payload)
	if !v.VerifyToken(payload, sig) {
		t.Fatalf("expected valid HMAC signature")
	}
	if v.VerifyToken(payload+"x", sig) {
		t.Fatalf("expected invalid HMAC signature for modified payload")
	}
}
