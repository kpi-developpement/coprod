package com.kyntus.coprod_backend.controller;

import com.kyntus.coprod_backend.domain.ImportKind;
import com.kyntus.coprod_backend.dto.ImportResponseDto;
import com.kyntus.coprod_backend.service.ExcelParserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/imports")
@RequiredArgsConstructor
public class ImportController {

    private final ExcelParserService excelParserService;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportResponseDto> uploadExcel(
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String kind) {
        ImportResponseDto response = excelParserService.importExcelFile(file, ImportKind.from(kind));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<ImportResponseDto>> listImports(@RequestParam(required = false) String kind) {
        return ResponseEntity.ok(excelParserService.getAllBatches(ImportKind.from(kind)));
    }

    @DeleteMapping("/{batchId}")
    public ResponseEntity<Object> deleteImport(@PathVariable Long batchId) {
        excelParserService.deleteBatch(batchId);
        return ResponseEntity.ok(Map.of("message", "Import supprimé avec succès"));
    }
}