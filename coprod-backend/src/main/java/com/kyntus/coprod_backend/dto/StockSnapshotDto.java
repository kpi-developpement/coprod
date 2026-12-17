package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockSnapshotDto {
    private Long batchId;
    private String fileName;
    private LocalDate dateReference;
    private Integer semaine;
    private String label;           // "S48"
    private long total;
    private long racc;
    private long sav;
    private long sup15;
    private long sup30;
    private boolean courant;
}
