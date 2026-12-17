package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockTrancheDto {
    private String code;            // LT5, GT5, GT15, GT30, GT60, SANS_DATE
    private String label;           // "<5 j"
    private Integer minJours;
    private Integer maxJours;       // null = sans borne haute
    private long racc;
    private long sav;
    private long autres;            // activités hors RACC / SAV
    private long total;
    private double part;            // % du stock
}
