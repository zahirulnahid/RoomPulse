<?php

namespace App\Http\Controllers;

use App\Services\PaperWorkspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Overleaf-style IEEE LaTeX paper editor, asset manager, and PDF preview/export API.
 */
class PaperController extends Controller
{
    public function index(PaperWorkspace $ws): JsonResponse
    {
        $files = $ws->listFiles();

        return response()->json([
            'files' => $files,
            'has_pdf' => $ws->pdfPath() !== null,
            'compiler' => $ws->findPdflatex()
                ? 'local'
                : (config('roomstudy.paper_compiler_url') ? 'remote' : 'none'),
            'log' => $ws->logContent(),
            'main_content' => $ws->readText('main.tex'),
            'bib_content' => $ws->readText('references.bib'),
        ]);
    }

    public function showFile(Request $request, PaperWorkspace $ws): JsonResponse
    {
        $path = (string) $request->query('path', 'main.tex');
        $content = $ws->readText($path);
        abort_if($content === null, 404, 'File not found or not editable');

        return response()->json(['path' => $ws->safePath($path), 'content' => $content]);
    }

    public function saveFile(Request $request, PaperWorkspace $ws): JsonResponse
    {
        $data = $request->validate([
            'path' => ['required', 'string', 'max:160'],
            'content' => ['present', 'string'],
        ]);
        abort_unless($ws->writeText($data['path'], $data['content']), 422, 'Invalid file path or extension');

        return response()->json(['ok' => true, 'path' => $ws->safePath($data['path'])]);
    }

    public function createFile(Request $request, PaperWorkspace $ws): JsonResponse
    {
        $data = $request->validate([
            'path' => ['required', 'string', 'max:160'],
            'content' => ['nullable', 'string'],
        ]);
        $safe = $ws->safePath($data['path']);
        abort_unless($safe !== null, 422, 'Invalid path');
        $full = $ws->root().'/'.$safe;
        if (File::exists($full)) {
            return response()->json(['message' => 'File already exists'], 422);
        }
        $stub = $data['content'] ?? (str_ends_with($safe, '.bib') ? "% BibTeX entries\n" : "% Section file\n");
        abort_unless($ws->writeText($safe, $stub), 422, 'Extension not allowed');

        return response()->json(['ok' => true, 'path' => $safe], 201);
    }

    public function upload(Request $request, PaperWorkspace $ws): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240'],
            'dir' => ['nullable', 'string', 'max:60'],
        ]);
        $saved = $ws->saveUpload($request->file('file'), (string) $request->input('dir', 'figures'));
        abort_unless($saved !== null, 422, 'Unsupported file type or name');

        return response()->json(['ok' => true, 'path' => $saved], 201);
    }

    public function uploadPdf(Request $request, PaperWorkspace $ws): JsonResponse
    {
        $request->validate(['file' => ['required', 'file', 'mimes:pdf', 'max:25600']]);
        abort_unless($ws->saveCompiledPdf($request->file('file')), 422, 'Invalid PDF file');

        return response()->json(['ok' => true, 'has_pdf' => true]);
    }

    public function deleteFile(Request $request, PaperWorkspace $ws): JsonResponse
    {
        $data = $request->validate(['path' => ['required', 'string', 'max:160']]);
        abort_unless($ws->deleteFile($data['path']), 422, 'Cannot delete main.tex or missing file');

        return response()->json(['ok' => true]);
    }

    public function reset(PaperWorkspace $ws): JsonResponse
    {
        $content = $ws->resetTemplate();
        abort_if($content === null, 404, 'Template not found');

        return response()->json(['ok' => true, 'path' => 'main.tex', 'content' => $content]);
    }

    public function compile(Request $request, PaperWorkspace $ws): JsonResponse
    {
        $entry = (string) $request->input('entry', 'main.tex');

        return response()->json($ws->compile($entry));
    }

    public function pdf(Request $request, PaperWorkspace $ws): BinaryFileResponse
    {
        $path = $ws->pdfPath();
        abort_if($path === null, 404, 'Compiled PDF not available yet');

        if ($request->boolean('download')) {
            return response()->download($path, 'roompulse_ieee_paper.pdf', ['Content-Type' => 'application/pdf']);
        }

        return response()->file($path, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="roompulse_ieee_paper.pdf"',
        ]);
    }

    public function asset(Request $request, PaperWorkspace $ws): BinaryFileResponse
    {
        $safe = $ws->safePath((string) $request->query('path', ''));
        abort_if($safe === null, 404);
        $full = $ws->root().'/'.$safe;
        abort_unless(File::exists($full), 404);
        $ext = strtolower(pathinfo($full, PATHINFO_EXTENSION));
        abort_unless(in_array($ext, array_merge(PaperWorkspace::IMAGE_EXTS, ['pdf']), true), 403);

        return response()->file($full);
    }

    public function exportZip(PaperWorkspace $ws): BinaryFileResponse
    {
        $tmp = storage_path('app/paper/roompulse-ieee-paper_'.time().'.zip');
        File::ensureDirectoryExists(dirname($tmp));
        abort_unless($ws->buildZip($tmp), 500, 'Could not build ZIP archive');

        return response()->download($tmp, 'roompulse-ieee-paper.zip')->deleteFileAfterSend(true);
    }
}
