<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Symfony\Component\Process\Process;
use ZipArchive;

/**
 * Manages the Overleaf-style IEEE LaTeX workspace under storage/app/paper/ieee-paper.
 * Seeds starter templates from resources/paper/ on first use, validates safe relative paths,
 * handles figure/asset uploads, builds ZIP archives, and compiles PDF via local pdflatex or
 * an optional remote compiler endpoint.
 */
class PaperWorkspace
{
    public const TEXT_EXTS = ['tex', 'bib', 'cls', 'sty', 'txt', 'md'];
    public const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];
    public const UPLOAD_EXTS = ['tex', 'bib', 'cls', 'sty', 'png', 'jpg', 'jpeg', 'pdf', 'svg', 'eps'];

    public function root(): string
    {
        return storage_path('app/paper/ieee-paper');
    }

    public function ensureSeeded(): void
    {
        $root = $this->root();
        File::ensureDirectoryExists($root.'/figures');
        File::ensureDirectoryExists($root.'/build');

        foreach (['main.tex', 'references.bib'] as $file) {
            $dst = $root.'/'.$file;
            $src = resource_path('paper/'.$file);
            if (! File::exists($dst) && File::exists($src)) {
                File::copy($src, $dst);
            }
        }
    }

    /** Overwrites main.tex from the repository template only when explicitly requested by the researcher. */
    public function resetTemplate(): ?string
    {
        $this->ensureSeeded();
        $src = resource_path('paper/main.tex');
        $dst = $this->root().'/main.tex';
        if (File::exists($src)) {
            File::copy($src, $dst);
        }

        return File::exists($dst) ? File::get($dst) : null;
    }

    /** Returns sanitized relative path or null if invalid / unsafe. */
    public function safePath(string $path): ?string
    {
        $path = ltrim(str_replace('\\', '/', trim($path)), '/');
        if ($path === '' || str_contains($path, '..') || str_contains($path, "\0")) {
            return null;
        }
        if (! preg_match('#^[A-Za-z0-9_./-]+$#', $path)) {
            return null;
        }
        if (str_starts_with($path, 'build/') || $path === 'build') {
            return null;
        }

        return $path;
    }

    public function listFiles(): array
    {
        $this->ensureSeeded();
        $root = $this->root();
        $files = [];
        foreach (File::allFiles($root) as $f) {
            $rel = str_replace('\\', '/', $f->getRelativePathname());
            if (str_starts_with($rel, 'build/')) {
                continue;
            }
            $ext = strtolower($f->getExtension());
            $files[] = [
                'path' => $rel,
                'name' => $f->getFilename(),
                'ext' => $ext,
                'size' => $f->getSize(),
                'editable' => in_array($ext, self::TEXT_EXTS, true),
                'image' => in_array($ext, self::IMAGE_EXTS, true),
                'updated_at' => $f->getMTime(),
            ];
        }
        usort($files, fn ($a, $b) => strcmp($a['path'], $b['path']));

        return $files;
    }

    public function readText(string $relPath): ?string
    {
        $safe = $this->safePath($relPath);
        if (! $safe) {
            return null;
        }
        $full = $this->root().'/'.$safe;
        if (! File::exists($full) || ! $this->isEditable($safe)) {
            return null;
        }

        return File::get($full);
    }

    public function writeText(string $relPath, string $content): bool
    {
        $this->ensureSeeded();
        $safe = $this->safePath($relPath);
        if (! $safe || ! $this->isEditable($safe)) {
            return false;
        }
        $full = $this->root().'/'.$safe;
        File::ensureDirectoryExists(dirname($full));
        File::put($full, $content);

        return true;
    }

    public function saveUpload(UploadedFile $file, string $dir = 'figures'): ?string
    {
        $this->ensureSeeded();
        $cleanDir = $dir === '' ? '' : ($this->safePath(trim($dir, '/')) ?? 'figures');
        $origName = preg_replace('/[^A-Za-z0-9_.-]/', '_', $file->getClientOriginalName());
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
        if (! in_array($ext, self::UPLOAD_EXTS, true)) {
            return null;
        }
        $rel = $cleanDir ? $cleanDir.'/'.$origName : $origName;
        $safe = $this->safePath($rel);
        if (! $safe) {
            return null;
        }
        $dest = $this->root().'/'.$safe;
        File::ensureDirectoryExists(dirname($dest));
        $file->move(dirname($dest), basename($dest));

        return $safe;
    }

    public function saveCompiledPdf(UploadedFile $file): bool
    {
        $this->ensureSeeded();
        if (strtolower($file->getClientOriginalExtension()) !== 'pdf') {
            return false;
        }
        $build = $this->root().'/build';
        File::ensureDirectoryExists($build);
        $file->move($build, 'main.pdf');

        return true;
    }

    public function deleteFile(string $relPath): bool
    {
        $safe = $this->safePath($relPath);
        if (! $safe || $safe === 'main.tex') {
            return false;
        }
        $full = $this->root().'/'.$safe;

        return File::exists($full) && File::delete($full);
    }

    public function pdfPath(): ?string
    {
        $p = $this->root().'/build/main.pdf';

        return File::exists($p) ? $p : null;
    }

    public function logContent(): string
    {
        $p = $this->root().'/build/compile.log';

        return File::exists($p) ? File::get($p) : '';
    }

    public function buildZip(string $outPath): bool
    {
        $this->ensureSeeded();
        $zip = new ZipArchive;
        if ($zip->open($outPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            return false;
        }
        foreach ($this->listFiles() as $f) {
            $zip->addFile($this->root().'/'.$f['path'], $f['path']);
        }
        $zip->close();

        return true;
    }

    public function findPdflatex(): ?string
    {
        try {
            $configured = (string) config('roomstudy.paper_pdflatex_bin');
            if ($configured !== '' && @is_executable($configured)) {
                return $configured;
            }
            foreach (['/Library/TeX/texbin/pdflatex', '/usr/local/bin/pdflatex', '/usr/bin/pdflatex'] as $cand) {
                if (@is_executable($cand)) {
                    return $cand;
                }
            }
            if (function_exists('proc_open')) {
                $proc = new Process(['which', 'pdflatex']);
                $proc->run();
                $found = trim($proc->getOutput());

                return $proc->isSuccessful() && $found !== '' ? $found : null;
            }
        } catch (\Throwable) {
            return null;
        }

        return null;
    }

    /**
     * Compile main.tex using local pdflatex+bibtex, or configured remote compiler endpoint.
     * Returns ['ok' => bool, 'mode' => string, 'message' => string, 'log' => string, 'has_pdf' => bool].
     */
    public function compile(string $entry = 'main.tex'): array
    {
        $this->ensureSeeded();
        $safeEntry = $this->safePath($entry) ?? 'main.tex';
        $root = $this->root();
        $build = $root.'/build';
        File::ensureDirectoryExists($build);

        if ($bin = $this->findPdflatex()) {
            return $this->compileLocal($bin, $safeEntry, $root, $build);
        }

        $remoteUrl = (string) config('roomstudy.paper_compiler_url');
        if ($remoteUrl !== '') {
            return $this->compileRemote($remoteUrl, $safeEntry, $build);
        }

        return [
            'ok' => false,
            'mode' => 'no_compiler',
            'message' => 'No pdflatex binary on this server and PAPER_COMPILER_URL is not configured. Use Live Draft Preview, upload a locally compiled PDF, or Export Overleaf ZIP.',
            'log' => $this->logContent(),
            'has_pdf' => $this->pdfPath() !== null,
        ];
    }

    private function compileLocal(string $bin, string $entry, string $root, string $build): array
    {
        if (! function_exists('proc_open')) {
            return [
                'ok' => false,
                'mode' => 'no_compiler',
                'message' => 'PHP proc_open() is disabled on this hosting server. Use IEEE Live Draft or Export ZIP.',
                'log' => $this->logContent(),
                'has_pdf' => $this->pdfPath() !== null,
            ];
        }
        $job = pathinfo($entry, PATHINFO_FILENAME);
        $cmd = [$bin, '-interaction=nonstopmode', '-output-directory='.$build, $entry];
        $log = '';

        $p1 = new Process($cmd, $root, null, null, 60);
        $p1->run();
        $log .= $p1->getOutput().$p1->getErrorOutput();

        $bib = dirname($bin).'/bibtex';
        if (is_executable($bib) && File::exists($build.'/'.$job.'.aux')) {
            $pb = new Process([$bib, $job], $build, ['BIBINPUTS' => $root.':', 'BSTINPUTS' => $root.':'], null, 30);
            $pb->run();
            $log .= "\n--- BIBTEX ---\n".$pb->getOutput().$pb->getErrorOutput();
        }

        $p2 = new Process($cmd, $root, null, null, 60);
        $p2->run();
        $p3 = new Process($cmd, $root, null, null, 60);
        $p3->run();
        $log .= "\n--- PASS 3 ---\n".$p3->getOutput().$p3->getErrorOutput();

        $builtPdf = $build.'/'.$job.'.pdf';
        if ($job !== 'main' && File::exists($builtPdf)) {
            File::copy($builtPdf, $build.'/main.pdf');
        }
        File::put($build.'/compile.log', $log);
        $ok = $p3->isSuccessful() && $this->pdfPath() !== null;

        return [
            'ok' => $ok,
            'mode' => 'local_pdflatex',
            'message' => $ok ? 'Compiled successfully via pdflatex.' : 'Compilation reported errors; inspect log.',
            'log' => $log,
            'has_pdf' => $this->pdfPath() !== null,
        ];
    }

    private function compileRemote(string $url, string $entry, string $build): array
    {
        $zipFile = $build.'/source.zip';
        if (! $this->buildZip($zipFile)) {
            return ['ok' => false, 'mode' => 'remote', 'message' => 'Failed to create source ZIP.', 'log' => '', 'has_pdf' => $this->pdfPath() !== null];
        }

        $req = Http::timeout(90);
        if ($tok = (string) config('roomstudy.paper_compiler_token')) {
            $req = $req->withToken($tok);
        }

        $res = $req->attach('archive', File::get($zipFile), 'paper.zip')
            ->post($url, ['entrypoint' => $entry]);
        File::delete($zipFile);

        if ($res->successful() && str_starts_with($res->body(), '%PDF')) {
            File::put($build.'/main.pdf', $res->body());
            File::put($build.'/compile.log', 'Compiled remotely at '.date('c'));

            return ['ok' => true, 'mode' => 'remote', 'message' => 'Compiled remotely.', 'log' => $this->logContent(), 'has_pdf' => true];
        }

        $err = 'Remote compiler error HTTP '.$res->status()."\n".$res->body();
        File::put($build.'/compile.log', $err);

        return ['ok' => false, 'mode' => 'remote', 'message' => 'Remote compilation failed.', 'log' => $err, 'has_pdf' => $this->pdfPath() !== null];
    }

    private function isEditable(string $path): bool
    {
        return in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), self::TEXT_EXTS, true);
    }
}
