package plugin

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/forbluehourlight/RSSBar/core/internal/db"
)

// Input is passed to an isolated extractor plugin (WASM via wasmtime/extism CLI or sandboxed executable) over stdin.
type Input struct {
	URL  string `json:"url"`
	HTML string `json:"html"`
}

// Output is returned by an isolated extractor plugin over stdout.
type Output struct {
	Items []db.Item `json:"items"`
	Error string    `json:"error,omitempty"`
}

// Manager discovers and invokes sandboxed extractor plugins stored in PluginsDir.
// Supports `.wasm` plugins when `wasmtime` is present in PATH, keeping the Core binary tiny on 1C1G VPSes.
type Manager struct {
	dir     string
	timeout time.Duration
}

func NewManager(dir string) *Manager {
	return &Manager{
		dir:     dir,
		timeout: 10 * time.Second,
	}
}

// List returns installed plugin names inside the plugins directory.
func (m *Manager) List() []string {
	entries, err := os.ReadDir(m.dir)
	if err != nil {
		return []string{}
	}
	var out []string
	for _, e := range entries {
		if e.IsDir() {
			continue
		}
		if strings.HasSuffix(e.Name(), ".wasm") {
			out = append(out, strings.TrimSuffix(e.Name(), ".wasm"))
		}
	}
	return out
}

// RunWASM executes a named .wasm extractor with strict wall-clock timeout and zero host filesystem access.
func (m *Manager) RunWASM(ctx context.Context, name string, in Input) (*Output, error) {
	clean := filepath.Base(name)
	wasmPath := filepath.Join(m.dir, clean+".wasm")
	if _, err := os.Stat(wasmPath); err != nil {
		return nil, fmt.Errorf("plugin %q not found: %w", clean, err)
	}
	wasmtimeBin, err := exec.LookPath("wasmtime")
	if err != nil {
		return nil, errors.New("wasmtime binary not installed; install wasmtime to execute .wasm extractor plugins")
	}

	payload, err := json.Marshal(in)
	if err != nil {
		return nil, err
	}

	runCtx, cancel := context.WithTimeout(ctx, m.timeout)
	defer cancel()

	// No --dir flags = zero host filesystem capabilities.
	cmd := exec.CommandContext(runCtx, wasmtimeBin, "run", "--max-wasm-stack=1048576", wasmPath)
	cmd.Stdin = bytes.NewReader(payload)
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("wasm plugin %q failed: %v (%s)", clean, err, strings.TrimSpace(stderr.String()))
	}
	var out Output
	if err := json.Unmarshal(stdout.Bytes(), &out); err != nil {
		return nil, fmt.Errorf("invalid plugin JSON output: %w", err)
	}
	if out.Error != "" {
		return &out, errors.New(out.Error)
	}
	return &out, nil
}
