<?php

namespace App\Support;

/**
 * Minimal ZIP writer with no dependency on the PHP zip extension (many shared hosts lack it).
 * Uses DEFLATE via zlib when available, otherwise stores files uncompressed.
 */
class ZipWriter
{
    /** @var resource */
    private $out;

    private array $central = [];

    private int $offset = 0;

    public function __construct(string $path)
    {
        $this->out = fopen($path, 'wb');
    }

    public function addFromString(string $name, string $data): void
    {
        $crc = crc32($data);
        $size = strlen($data);
        $method = 0;
        $body = $data;
        if (function_exists('gzdeflate')) {
            $deflated = gzdeflate($data, 6);
            if ($deflated !== false && strlen($deflated) < $size) {
                $method = 8;
                $body = $deflated;
            }
        }
        [$time, $date] = $this->dosTime(time());
        $flags = 0x0800; // UTF-8 file names

        $local = pack('VvvvvvVVVvv', 0x04034B50, 20, $flags, $method, $time, $date, $crc, strlen($body), $size, strlen($name), 0).$name;
        fwrite($this->out, $local);
        fwrite($this->out, $body);

        $this->central[] = pack('VvvvvvvVVVvvvvvVV', 0x02014B50, 20, 20, $flags, $method, $time, $date, $crc, strlen($body), $size,
            strlen($name), 0, 0, 0, 0, 0, $this->offset).$name;
        $this->offset += strlen($local) + strlen($body);
    }

    public function close(): void
    {
        $dir = implode('', $this->central);
        fwrite($this->out, $dir);
        fwrite($this->out, pack('VvvvvVVv', 0x06054B50, 0, 0, count($this->central), count($this->central), strlen($dir), $this->offset, 0));
        fclose($this->out);
    }

    private function dosTime(int $ts): array
    {
        $d = getdate($ts);

        return [
            ($d['hours'] << 11) | ($d['minutes'] << 5) | intdiv($d['seconds'], 2),
            (max(0, $d['year'] - 1980) << 9) | ($d['mon'] << 5) | $d['mday'],
        ];
    }
}
