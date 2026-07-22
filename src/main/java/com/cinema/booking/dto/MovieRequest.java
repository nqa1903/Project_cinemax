package com.cinema.booking.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class MovieRequest {

    @NotBlank(message = "Tên phim không được để trống")
    @Size(min = 1, max = 200, message = "Tên phim không được vượt quá 200 ký tự")
    private String title;

    @Size(max = 1000, message = "Mô tả không được vượt quá 1000 ký tự")
    private String description;

    @Min(value = 1, message = "Thời lượng phim phải ít nhất 1 phút")
    private Integer durationMinutes;

    private String releaseDate; // Parsed in service/controller

    private String posterUrl;

    private String trailerUrl;
}
