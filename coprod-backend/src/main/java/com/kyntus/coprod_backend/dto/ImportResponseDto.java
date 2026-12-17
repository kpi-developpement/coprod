package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportResponseDto {
    private Long batchId;
    private String fileName;
    private Integer totalRowsInserted;
    private Long processingTimeMs;
    private LocalDateTime uploadedAt;
    private String kind;
    private LocalDate exportDate;
    private String message;
}