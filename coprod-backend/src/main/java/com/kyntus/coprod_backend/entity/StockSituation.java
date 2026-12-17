package com.kyntus.coprod_backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Situation saisie à la main pour un dossier non clos (ex : « mutation ko », « cellule expertise »).
 * Clé = numéro d'intervention : la note survit aux injections hebdomadaires suivantes.
 */
@Entity
@Table(name = "stock_situations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StockSituation {

    @Id
    @Column(name = "num_inter", length = 50)
    private String numInter;

    @Column(name = "situation", length = 500, nullable = false)
    private String situation;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
